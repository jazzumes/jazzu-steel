import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class BarsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByNo(barNo: string) {
    return this.prisma.rolledBar.findUnique({ where: { barNo } });
  }

  create(data: Prisma.RolledBarUncheckedCreateInput) {
    return this.prisma.rolledBar.create({ data });
  }
}
