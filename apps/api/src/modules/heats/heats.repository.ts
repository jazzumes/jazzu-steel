import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import { PrismaService } from "../../prisma/prisma.service.js";

// Repository pattern (prompt.md §4): the only place that talks to Prisma
// for the heat aggregate. Services never import @prisma/client directly.

@Injectable()
export class HeatsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByHeatNo(heatNo: string) {
    return this.prisma.heat.findUnique({
      where: { heatNo },
      include: { charges: { orderBy: { addedAt: "asc" } } },
    });
  }

  list(args: { plantCode?: string; from?: Date; to?: Date; take?: number; skip?: number }) {
    const where: Prisma.HeatWhereInput = {};
    if (args.plantCode) where.plantCode = args.plantCode;
    if (args.from || args.to) {
      where.heatStartAt = {};
      if (args.from) where.heatStartAt.gte = args.from;
      if (args.to) where.heatStartAt.lte = args.to;
    }
    return this.prisma.heat.findMany({
      where,
      orderBy: { heatStartAt: "desc" },
      take: args.take ?? 50,
      skip: args.skip ?? 0,
    });
  }

  create(data: Prisma.HeatUncheckedCreateInput) {
    return this.prisma.heat.create({ data });
  }

  update(heatNo: string, data: Prisma.HeatUncheckedUpdateInput) {
    return this.prisma.heat.update({ where: { heatNo }, data });
  }

  addCharge(data: Prisma.HeatChargeUncheckedCreateInput) {
    return this.prisma.heatCharge.create({ data });
  }

  // R1: only `tap_at`, `tap_weight_kg`, `tap_temp_c`, `energy_kwh`, `status`
  // (and computed `tap_to_tap_min`) may be updated after creation. The
  // service is responsible for blocking other fields; the repo just wraps.

  // For genealogy lookups we expose the view directly via raw SQL — Prisma
  // doesn't model views well across joins.
  bundleGenealogy(bundleNo: string) {
    return this.prisma.$queryRaw<Array<{
      bundle_no: string; grade: string; diameter_mm: number | null;
      bundle_weight_kg: number | null; bar_no: string;
      rolled_at: Date | null; billet_no: string; cast_at: Date | null;
      heat_no: string; furnace_id: string; operator_emp_id: string | null;
      tap_at: Date | null; grade_target: string;
    }>>`SELECT * FROM v_bundle_genealogy WHERE bundle_no = ${bundleNo}`;
  }
}
