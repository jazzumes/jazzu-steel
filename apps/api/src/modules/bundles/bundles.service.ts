import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import type {
  CreateBundleInput,
  LinkBarsToBundleInput,
  PlantCode,
} from "@jazzu/shared";
import { BundlesRepository } from "./bundles.repository.js";
import { BarsService } from "../bars/bars.service.js";
import { HeatsService } from "../heats/heats.service.js";
import { NumberAllocator } from "../../common/number-allocator.service.js";
import { AuditService } from "../../audit/audit.service.js";
import { JazzuDomainError, NotFoundDomainError } from "../../errors/domain-error.js";

@Injectable()
export class BundlesService {
  constructor(
    private readonly repo: BundlesRepository,
    private readonly bars: BarsService,
    private readonly heats: HeatsService,
    private readonly numbers: NumberAllocator,
    private readonly audit: AuditService,
  ) {}

  async create(input: CreateBundleInput) {
    const bundledAt = input.bundledAt ? new Date(input.bundledAt) : new Date();
    const bundleNo = await this.numbers.allocateBundleNo(input.plantCode as PlantCode, bundledAt);
    // R2: bundle starts in "open" — cannot become "bundled" until at least
    // one bar is linked. Enforced in linkBars().
    const bundle = await this.repo.create({
      bundleNo,
      grade: input.grade,
      diameterMm: new Prisma.Decimal(input.diameterMm),
      lengthM: new Prisma.Decimal(input.lengthM),
      bundleWeightKg: input.bundleWeightKg,
      bundleCount: input.bundleCount,
      bundledAt,
      status: "open",
    });
    await this.audit.record({ entityType: "bundle", entityId: bundleNo, action: "create", after: bundle });
    return bundle;
  }

  async getOrFail(bundleNo: string) {
    const b = await this.repo.findByNo(bundleNo);
    if (!b) throw new NotFoundDomainError("bundle_not_found", `bundle ${bundleNo} not found`);
    return b;
  }

  async linkBars(bundleNo: string, input: LinkBarsToBundleInput) {
    const bundle = await this.getOrFail(bundleNo);
    if (bundle.status === "dispatched" || bundle.status === "tested") {
      throw new JazzuDomainError(
        "bundle_already_finalized",
        `cannot modify bundle ${bundleNo} in status ${bundle.status}`,
      );
    }
    // Validate every bar exists (R2 — no orphan bars in a bundle).
    for (const barNo of input.barNos) {
      const bar = await this.bars.getOrFail(barNo).catch(() => null);
      if (!bar) {
        throw new JazzuDomainError(
          "orphan_bundle",
          `cannot link bar ${barNo} — it does not exist`,
        );
      }
    }
    const result = await this.repo.linkBars(bundleNo, input.barNos);
    if (result.conflicts.length > 0) {
      throw new JazzuDomainError(
        "validation_failed",
        "one or more bars already belong to another bundle",
        422,
        { conflicts: result.conflicts },
      );
    }
    await this.audit.record({
      entityType: "bundle",
      entityId: bundleNo,
      action: "update",
      before: { status: bundle.status, barCount: bundle.bars.length },
      after: { status: "bundled", linkedBars: input.barNos },
    });
    return result.updated;
  }

  // Genealogy lookup uses the v_bundle_genealogy view (spec.md §3.2).
  async genealogy(bundleNo: string) {
    await this.getOrFail(bundleNo);
    const rows = await this.heats.bundleGenealogy(bundleNo);
    if (rows.length === 0) {
      // Bundle exists but has no bars yet — return shape with empty chain.
      return { bundleNo, chain: [] };
    }
    return {
      bundleNo,
      grade: rows[0]!.grade,
      diameterMm: rows[0]!.diameter_mm,
      bundleWeightKg: rows[0]!.bundle_weight_kg,
      chain: rows.map((r) => ({
        bar: { barNo: r.bar_no, rolledAt: r.rolled_at },
        billet: { billetNo: r.billet_no, castAt: r.cast_at },
        heat: {
          heatNo: r.heat_no,
          furnaceId: r.furnace_id,
          operatorEmpId: r.operator_emp_id,
          tapAt: r.tap_at,
          gradeTarget: r.grade_target,
        },
      })),
    };
  }
}
