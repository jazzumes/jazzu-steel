import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class AlertsRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: Prisma.AlertUncheckedCreateInput) {
    return this.prisma.alert.create({ data });
  }

  list(args: { plantCode?: string; entityId?: string; take?: number }) {
    const where: Prisma.AlertWhereInput = {};
    if (args.plantCode) where.plantCode = args.plantCode;
    if (args.entityId) where.entityId = args.entityId;
    return this.prisma.alert.findMany({
      where,
      orderBy: { raisedAt: "desc" },
      take: args.take ?? 50,
    });
  }
}
