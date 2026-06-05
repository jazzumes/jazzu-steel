import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class EnergyRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Bulk insert into the Timescale hypertable. Uses createMany with
  // skipDuplicates so the edge can safely re-send a batch on retry —
  // the (time, meter_id) primary key dedupes.
  insertSamples(rows: Prisma.EnergySampleUncheckedCreateInput[]) {
    return this.prisma.energySample.createMany({
      data: rows,
      skipDuplicates: true,
    });
  }

  /** Totaliser samples for one meter inside a window (sorted asc). */
  samplesInWindow(meterId: string, from: Date, to: Date) {
    return this.prisma.energySample.findMany({
      where: { meterId, time: { gte: from, lte: to } },
      orderBy: { time: "asc" },
    });
  }

  attributionForHeat(heatNo: string) {
    return this.prisma.heatEnergyAttribution.findUnique({ where: { heatNo } });
  }

  upsertAttribution(data: Prisma.HeatEnergyAttributionUncheckedCreateInput) {
    return this.prisma.heatEnergyAttribution.upsert({
      where: { heatNo: data.heatNo },
      update: {
        furnaceKwh: data.furnaceKwh,
        kwhPerTonne: data.kwhPerTonne,
        rhfOilLitres: data.rhfOilLitres,
        biomassKg: data.biomassKg,
        millKwh: data.millKwh,
        computedAt: new Date(),
      },
      create: data,
    });
  }
}
