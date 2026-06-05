import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import { PrismaService } from "../../prisma/prisma.service.js";

// Pre-aggregated read-side for the energy dashboard. v1 keeps it as
// SQL queries against the live tables; if dashboards get heavy in M5
// we'll add Timescale continuous aggregates.

interface ShiftSummary {
  date: string;       // YYYY-MM-DD IST
  shiftCode: "A" | "B" | "C";
  heatsCompleted: number;
  totalTappedKg: number;
  totalFurnaceKwh: number;
  kwhPerTonne: number | null;
  biomassKg: number;
  rhfOilLitres: number;
}

@Injectable()
export class DashboardsService {
  constructor(private readonly prisma: PrismaService) {}

  async shiftSummary(plant: string, isoDate: string): Promise<ShiftSummary[]> {
    // We bucket heats by their stored shift_code (set at create time
    // per R7) and limit to the IST date passed in. tap_at boundary
    // matches what operators see on the floor.
    const start = new Date(`${isoDate}T00:00:00+05:30`);
    const end = new Date(`${isoDate}T23:59:59+05:30`);

    const heats = await this.prisma.heat.findMany({
      where: {
        plantCode: plant,
        status: "tapped",
        tapAt: { gte: start, lte: end },
      },
      include: { energyAttribution: true },
    });

    const biomass = await this.prisma.biomassLog.findMany({
      where: { plantCode: plant, logDate: new Date(isoDate) },
    });
    const biomassByDay = biomass.reduce((acc, b) => acc + b.quantityKg, 0);

    const out: ShiftSummary[] = [];
    for (const shift of ["A", "B", "C"] as const) {
      const inShift = heats.filter((h) => h.shiftCode === shift);
      const totalKg = inShift.reduce((acc, h) => acc + (h.tapWeightKg ?? 0), 0);
      const totalKwh = inShift.reduce((acc, h) =>
        acc + (h.energyAttribution?.furnaceKwh ? Number(h.energyAttribution.furnaceKwh) : 0), 0);
      out.push({
        date: isoDate,
        shiftCode: shift,
        heatsCompleted: inShift.length,
        totalTappedKg: totalKg,
        totalFurnaceKwh: Math.round(totalKwh * 100) / 100,
        kwhPerTonne: totalKg > 0
          ? Math.round((totalKwh / (totalKg / 1000)) * 100) / 100
          : null,
        biomassKg: biomassByDay,    // biomass is daily, not shift-scoped
        rhfOilLitres: 0,             // RHF integration arrives later in M4 polish
      });
    }
    return out;
  }

  // Group roll-up for the promoter dashboard (prod.md §9). Per-plant
  // production, kWh/MT, MTCs MTD, alerts MTD. Single SQL pass per plant
  // — fine for v1 with 1-3 plants. Move to a CAGG when we scale.
  async groupRollup(plants: readonly string[]): Promise<Array<{
    plantCode: string;
    productionMtMtd: number;
    heatsMtd: number;
    avgKwhPerTonne: number | null;
    mtcsMtd: number;
    alertsMtd: number;
  }>> {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const out: Array<{
      plantCode: string;
      productionMtMtd: number;
      heatsMtd: number;
      avgKwhPerTonne: number | null;
      mtcsMtd: number;
      alertsMtd: number;
    }> = [];
    for (const plant of plants) {
      const heats = await this.prisma.heat.findMany({
        where: { plantCode: plant, status: "tapped", tapAt: { gte: monthStart } },
        include: { energyAttribution: true },
      });
      const tappedKg = heats.reduce((acc, h) => acc + (h.tapWeightKg ?? 0), 0);
      const kwhArr = heats
        .map((h) => h.energyAttribution?.kwhPerTonne ? Number(h.energyAttribution.kwhPerTonne) : null)
        .filter((v): v is number => v !== null);
      const avgKwhPerT = kwhArr.length > 0
        ? Math.round((kwhArr.reduce((a, b) => a + b, 0) / kwhArr.length) * 100) / 100
        : null;
      const mtcsMtd = await this.prisma.mtc.count({
        where: { mtcNo: { startsWith: `MTC-${plant}-` }, createdAt: { gte: monthStart } },
      });
      const alertsMtd = await this.prisma.alert.count({
        where: { plantCode: plant, raisedAt: { gte: monthStart } },
      });
      out.push({
        plantCode: plant,
        productionMtMtd: Math.round(tappedKg / 1000 * 100) / 100,
        heatsMtd: heats.length,
        avgKwhPerTonne: avgKwhPerT,
        mtcsMtd,
        alertsMtd,
      });
    }
    return out;
  }

  // Recent meter samples for the energy page trend chart. Aggregated
  // to 5-minute buckets to keep the response light.
  async meterTrend(meterId: string, fromIso: string, toIso: string) {
    const rows = await this.prisma.$queryRaw<Array<{ bucket: Date; v: Prisma.Decimal }>>(
      Prisma.sql`
        SELECT time_bucket('5 minutes', time) AS bucket,
               last(value, time) AS v
        FROM energy_samples
        WHERE meter_id = ${meterId}
          AND time >= ${new Date(fromIso)}
          AND time <= ${new Date(toIso)}
        GROUP BY bucket
        ORDER BY bucket ASC
      `,
    );
    return rows.map((r) => ({ time: r.bucket, value: Number(r.v) }));
  }
}
