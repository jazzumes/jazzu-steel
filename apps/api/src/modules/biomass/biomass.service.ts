import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import type { BiomassLogInput } from "@jazzu/shared";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../../audit/audit.service.js";
import { JazzuDomainError } from "../../errors/domain-error.js";

@Injectable()
export class BiomassService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async record(input: BiomassLogInput) {
    try {
      const row = await this.prisma.biomassLog.create({
        data: {
          plantCode: input.plantCode,
          logDate: new Date(input.logDate),
          biomassType: input.biomassType,
          quantityKg: input.quantityKg,
          recordedByEmpId: input.recordedByEmpId,
          weighbridgeSlipNo: input.weighbridgeSlipNo ?? null,
        },
      });
      await this.audit.record({
        entityType: "heat", entityId: `biomass:${input.plantCode}:${input.logDate}`,
        action: "create", after: row,
      });
      return row;
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        // Unique (plant_code, log_date, biomass_type) — daily log already exists.
        throw new JazzuDomainError(
          "validation_failed",
          `biomass log already recorded for ${input.plantCode} ${input.logDate} ${input.biomassType}`,
        );
      }
      throw err;
    }
  }

  list(args: { plantCode?: string; from?: Date; to?: Date }) {
    return this.prisma.biomassLog.findMany({
      where: {
        ...(args.plantCode ? { plantCode: args.plantCode } : {}),
        ...(args.from || args.to ? {
          logDate: { ...(args.from ? { gte: args.from } : {}), ...(args.to ? { lte: args.to } : {}) },
        } : {}),
      },
      orderBy: { logDate: "desc" },
      take: 200,
    });
  }
}
