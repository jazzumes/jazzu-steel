import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class BundlesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByNo(bundleNo: string) {
    return this.prisma.bundle.findUnique({
      where: { bundleNo },
      include: { bars: true },
    });
  }

  create(data: Prisma.BundleUncheckedCreateInput) {
    return this.prisma.bundle.create({ data });
  }

  update(bundleNo: string, data: Prisma.BundleUncheckedUpdateInput) {
    return this.prisma.bundle.update({ where: { bundleNo }, data });
  }

  // Atomic: link N bars + flip status to "bundled" in one transaction.
  // Bars must exist (FK enforces) and must not already belong to another bundle.
  async linkBars(bundleNo: string, barNos: string[]) {
    return this.prisma.$transaction(async (tx) => {
      // Pre-check: any bar already linked elsewhere?
      const conflicts = await tx.bundleBar.findMany({
        where: { barNo: { in: barNos }, NOT: { bundleNo } },
      });
      if (conflicts.length > 0) {
        return { conflicts };
      }
      for (const barNo of barNos) {
        await tx.bundleBar.upsert({
          where: { bundleNo_barNo: { bundleNo, barNo } },
          update: {},
          create: { bundleNo, barNo },
        });
      }
      const updated = await tx.bundle.update({
        where: { bundleNo },
        data: { status: "bundled" },
      });
      return { updated, conflicts: [] as { bundleNo: string; barNo: string }[] };
    });
  }
}
