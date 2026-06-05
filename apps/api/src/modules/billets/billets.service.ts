import { Injectable } from "@nestjs/common";
import type { CreateBilletInput, PlantCode } from "@jazzu/shared";
import { parseHeatNo } from "@jazzu/domain";
import { BilletsRepository } from "./billets.repository.js";
import { HeatsService } from "../heats/heats.service.js";
import { NumberAllocator } from "../../common/number-allocator.service.js";
import { AuditService } from "../../audit/audit.service.js";
import { JazzuDomainError, NotFoundDomainError } from "../../errors/domain-error.js";

@Injectable()
export class BilletsService {
  constructor(
    private readonly repo: BilletsRepository,
    private readonly heats: HeatsService,
    private readonly numbers: NumberAllocator,
    private readonly audit: AuditService,
  ) {}

  async create(input: CreateBilletInput) {
    // R1 implication: billets cannot orphan to a non-existent heat.
    const heat = await this.heats.getOrFail(input.heatNo);
    if (heat.status !== "tapped" && heat.status !== "rejected") {
      throw new JazzuDomainError(
        "heat_invalid_status_for_op",
        `heat ${input.heatNo} must be tapped before casting billets (was ${heat.status})`,
      );
    }
    const castAt = input.castAt ? new Date(input.castAt) : new Date();
    const { plantCode } = parseHeatNo(input.heatNo);
    const billetNo = await this.numbers.allocateBilletNo(plantCode as PlantCode, castAt);

    const billet = await this.repo.create({
      billetNo,
      heatNo: input.heatNo,
      crossSectionMm: input.crossSectionMm ?? null,
      lengthMm: input.lengthMm ?? null,
      weightKg: input.weightKg,
      castAt,
      status: "cast",
    });
    await this.audit.record({ entityType: "billet", entityId: billetNo, action: "create", after: billet });
    return billet;
  }

  async getOrFail(billetNo: string) {
    const b = await this.repo.findByNo(billetNo);
    if (!b) throw new NotFoundDomainError("billet_not_found", `billet ${billetNo} not found`);
    return b;
  }

  listByHeat(heatNo: string) {
    return this.repo.listByHeat(heatNo);
  }
}
