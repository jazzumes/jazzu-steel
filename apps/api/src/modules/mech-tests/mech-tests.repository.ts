import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class MechTestsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: Prisma.MechTestUncheckedCreateInput) {
    return this.prisma.mechTest.create({ data });
  }
  listByBundle(bundleNo: string) {
    return this.prisma.mechTest.findMany({
      where: { bundleNo },
      orderBy: { testedAt: "desc" },
    });
  }
  // Latest test for the bundle drives the R3 precondition check.
  latestForBundle(bundleNo: string) {
    return this.prisma.mechTest.findFirst({
      where: { bundleNo },
      orderBy: { testedAt: "desc" },
    });
  }
}
