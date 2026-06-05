import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class AuditQueryService {
  constructor(private readonly prisma: PrismaService) {}

  list(args: {
    entityType?: string;
    entityId?: string;
    actor?: string;
    from?: Date;
    to?: Date;
    take?: number;
  }) {
    const where: Prisma.AuditLogWhereInput = {};
    if (args.entityType) where.entityType = args.entityType;
    if (args.entityId) where.entityId = args.entityId;
    if (args.actor) where.actorEmpId = args.actor;
    if (args.from || args.to) {
      where.occurredAt = {};
      if (args.from) where.occurredAt.gte = args.from;
      if (args.to) where.occurredAt.lte = args.to;
    }
    return this.prisma.auditLog.findMany({
      where,
      orderBy: { occurredAt: "desc" },
      take: Math.min(args.take ?? 200, 1000),
    });
  }
}
