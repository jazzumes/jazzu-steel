import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import type { CreateBarInput, PlantCode } from "@jazzu/shared";
import { parseBilletNo } from "@jazzu/domain";
import { BarsRepository } from "./bars.repository.js";
import { BilletsService } from "../billets/billets.service.js";
import { NumberAllocator } from "../../common/number-allocator.service.js";
import { AuditService } from "../../audit/audit.service.js";
import { JazzuDomainError, NotFoundDomainError } from "../../errors/domain-error.js";

@Injectable()
export class BarsService {
  constructor(
    private readonly repo: BarsRepository,
    private readonly billets: BilletsService,
    private readonly numbers: NumberAllocator,
    private readonly audit: AuditService,
  ) {}

  async create(input: CreateBarInput) {
    // R2 — every rolled bar MUST reference a billet. We reject early
    // with a typed reason rather than relying on the FK constraint
    // alone, which would surface as a 500.
    const billet = await this.billets.getOrFail(input.billetNo).catch(() => null);
    if (!billet) {
      throw new JazzuDomainError(
        "orphan_bar",
        `cannot create bar — billet ${input.billetNo} does not exist`,
      );
    }
    const rolledAt = input.rolledAt ? new Date(input.rolledAt) : new Date();
    const { plantCode } = parseBilletNo(input.billetNo);
    const barNo = await this.numbers.allocateBarNo(plantCode as PlantCode, rolledAt);

    const bar = await this.repo.create({
      barNo,
      billetNo: input.billetNo,
      diameterMm: new Prisma.Decimal(input.diameterMm),
      grade: input.grade,
      lengthM: new Prisma.Decimal(input.lengthM),
      weightKg: input.weightKg,
      millLine: input.millLine ?? null,
      rolledAt,
    });
    await this.audit.record({ entityType: "rolled_bar", entityId: barNo, action: "create", after: bar });
    return bar;
  }

  async getOrFail(barNo: string) {
    const b = await this.repo.findByNo(barNo);
    if (!b) throw new NotFoundDomainError("bar_not_found", `bar ${barNo} not found`);
    return b;
  }
}
