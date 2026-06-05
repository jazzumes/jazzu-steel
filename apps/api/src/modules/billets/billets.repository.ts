import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class BilletsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByNo(billetNo: string) {
    return this.prisma.billet.findUnique({ where: { billetNo } });
  }

  listByHeat(heatNo: string) {
    return this.prisma.billet.findMany({ where: { heatNo }, orderBy: { castAt: "asc" } });
  }

  create(data: Prisma.BilletUncheckedCreateInput) {
    return this.prisma.billet.create({ data });
  }
}
