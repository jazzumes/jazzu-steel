import { Injectable } from "@nestjs/common";
import type {
  CreateHeatInput,
  AddHeatChargeInput,
  TapHeatInput,
  PlantCode,
} from "@jazzu/shared";
import { shiftCodeForUtc } from "@jazzu/domain";
import { HeatsRepository } from "./heats.repository.js";
import { AuditService } from "../../audit/audit.service.js";
import { NumberAllocator } from "../../common/number-allocator.service.js";
import { JazzuDomainError, NotFoundDomainError } from "../../errors/domain-error.js";

// Heat lifecycle. Enforces:
//   R1 — heat_no, plant_code, furnace_id, heat_start_at immutable post-create
//   R6 — every mutation writes an audit row
//   R7 — shift derived server-side from heat_start_at (never trust client)

@Injectable()
export class HeatsService {
  constructor(
    private readonly repo: HeatsRepository,
    private readonly audit: AuditService,
    private readonly numbers: NumberAllocator,
  ) {}

  async create(input: CreateHeatInput) {
    const heatStartAt = input.heatStartAt ? new Date(input.heatStartAt) : new Date();
    const heatNo = await this.numbers.allocateHeatNo(input.plantCode as PlantCode, heatStartAt);
    const shiftCode = shiftCodeForUtc(heatStartAt);

    const heat = await this.repo.create({
      heatNo,
      plantCode: input.plantCode,
      furnaceId: input.furnaceId,
      shiftCode,
      operatorEmpId: input.operatorEmpId ?? null,
      gradeTarget: input.gradeTarget,
      heatStartAt,
      status: "created",
    });
    await this.audit.record({ entityType: "heat", entityId: heatNo, action: "create", after: heat });
    return heat;
  }

  async getOrFail(heatNo: string) {
    const h = await this.repo.findByHeatNo(heatNo);
    if (!h) throw new NotFoundDomainError("heat_not_found", `heat ${heatNo} not found`);
    return h;
  }

  async list(args: { plantCode?: string; from?: Date; to?: Date; take?: number; skip?: number }) {
    return this.repo.list(args);
  }

  async addCharge(heatNo: string, input: AddHeatChargeInput) {
    const heat = await this.getOrFail(heatNo);
    if (heat.status === "tapped" || heat.status === "rejected") {
      throw new JazzuDomainError(
        "heat_invalid_status_for_op",
        `cannot add charge to heat in status ${heat.status}`,
      );
    }
    const addedAt = input.addedAt ? new Date(input.addedAt) : new Date();
    const before = heat;
    const charge = await this.repo.addCharge({
      heatNo,
      materialType: input.materialType,
      materialLot: input.materialLot ?? null,
      weightKg: input.weightKg,
      addedAt,
    });
    // Bump status to charging on first charge.
    let after = heat;
    if (heat.status === "created") {
      after = await this.repo.update(heatNo, { status: "charging" });
    }
    await this.audit.record({
      entityType: "heat",
      entityId: heatNo,
      action: "update",
      before: { status: before.status },
      after: { status: after.status, addedCharge: charge.id.toString() },
    });
    return { heat: after, charge };
  }

  async tap(heatNo: string, input: TapHeatInput) {
    const heat = await this.getOrFail(heatNo);
    if (heat.status === "tapped") {
      throw new JazzuDomainError("heat_already_tapped", `heat ${heatNo} is already tapped`);
    }
    if (heat.status === "rejected") {
      throw new JazzuDomainError("heat_invalid_status_for_op", `heat ${heatNo} was rejected`);
    }
    const tapAt = input.tapAt ? new Date(input.tapAt) : new Date();
    const before = {
      status: heat.status,
      tapAt: heat.tapAt,
      tapWeightKg: heat.tapWeightKg,
    };
    const after = await this.repo.update(heatNo, {
      tapAt,
      tapWeightKg: input.tapWeightKg,
      tapTempC: input.tapTempC ?? null,
      tapToTapMin: input.tapToTapMin ?? null,
      energyKwh: input.energyKwh ?? null,
      status: "tapped",
    });
    await this.audit.record({
      entityType: "heat",
      entityId: heatNo,
      action: "update",
      before,
      after: { status: after.status, tapAt: after.tapAt, tapWeightKg: after.tapWeightKg },
    });
    return after;
  }

  bundleGenealogy(bundleNo: string) {
    return this.repo.bundleGenealogy(bundleNo);
  }
}
