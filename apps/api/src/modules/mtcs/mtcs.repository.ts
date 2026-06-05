import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class MtcsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByNo(mtcNo: string) {
    return this.prisma.mtc.findUnique({ where: { mtcNo } });
  }

  findByQrToken(qrToken: string) {
    return this.prisma.mtc.findUnique({ where: { qrToken } });
  }

  list(args: { plantPrefix?: string; status?: string; take?: number }) {
    const where: Prisma.MtcWhereInput = {};
    if (args.status) where.status = args.status;
    if (args.plantPrefix) where.mtcNo = { startsWith: args.plantPrefix };
    return this.prisma.mtc.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: args.take ?? 100,
    });
  }

  create(data: Prisma.MtcUncheckedCreateInput) {
    return this.prisma.mtc.create({ data });
  }

  update(mtcNo: string, data: Prisma.MtcUncheckedUpdateInput) {
    return this.prisma.mtc.update({ where: { mtcNo }, data });
  }
}
