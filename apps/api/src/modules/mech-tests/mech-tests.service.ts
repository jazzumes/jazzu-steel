import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import type { SubmitMechTestInput } from "@jazzu/shared";
import { evaluateMech } from "@jazzu/domain";
import { MechTestsRepository } from "./mech-tests.repository.js";
import { BundlesService } from "../bundles/bundles.service.js";
import { GradeMechSpecsService } from "../grade-mech-specs/grade-mech-specs.service.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../../audit/audit.service.js";
import { JazzuDomainError } from "../../errors/domain-error.js";

@Injectable()
export class MechTestsService {
  constructor(
    private readonly repo: MechTestsRepository,
    private readonly bundles: BundlesService,
    private readonly mechSpecs: GradeMechSpecsService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async submit(input: SubmitMechTestInput) {
    const bundle = await this.bundles.getOrFail(input.bundleNo);
    if (bundle.status === "open") {
      throw new JazzuDomainError(
        "bundle_not_tested",
        `bundle ${input.bundleNo} has no bars linked yet`,
      );
    }
    if (bundle.status === "dispatched") {
      throw new JazzuDomainError(
        "bundle_already_finalized",
        `bundle ${input.bundleNo} already dispatched — cannot retest`,
      );
    }

    const spec = await this.mechSpecs.specFor(bundle.grade);
    if (!spec) {
      throw new JazzuDomainError(
        "validation_failed",
        `no mechanical spec for grade ${bundle.grade} — seed grade_mech_specs`,
      );
    }

    const evaluation = evaluateMech(
      {
        yieldMpa: input.yieldMpa ?? null,
        utsMpa: input.utsMpa ?? null,
        utsYsRatio: input.utsYsRatio ?? null,
        elongationPct: input.elongationPct ?? null,
        bendResult: input.bendResult ?? null,
        bendMandrel: input.bendMandrel ?? null,
        rebendResult: input.rebendResult ?? null,
        rebendMandrel: input.rebendMandrel ?? null,
      },
      spec,
    );

    const testedAt = input.testedAt ? new Date(input.testedAt) : new Date();
    const created = await this.prisma.$transaction(async (tx) => {
      const t = await tx.mechTest.create({
        data: {
          bundleNo: input.bundleNo,
          testedByEmpId: input.testedByEmpId,
          testedAt,
          yieldMpa: input.yieldMpa !== undefined ? new Prisma.Decimal(input.yieldMpa) : null,
          utsMpa: input.utsMpa !== undefined ? new Prisma.Decimal(input.utsMpa) : null,
          utsYsRatio: evaluation.derivedUtsYsRatio !== null
            ? new Prisma.Decimal(evaluation.derivedUtsYsRatio)
            : null,
          elongationPct: input.elongationPct !== undefined ? new Prisma.Decimal(input.elongationPct) : null,
          bendResult: input.bendResult ?? null,
          bendMandrel: input.bendMandrel ?? null,
          rebendResult: input.rebendResult ?? null,
          rebendMandrel: input.rebendMandrel ?? null,
          massPerMKg: input.massPerMKg !== undefined ? new Prisma.Decimal(input.massPerMKg) : null,
          massVariationPct: input.massVariationPct !== undefined ? new Prisma.Decimal(input.massVariationPct) : null,
          verdict: evaluation.verdict,
          remarks: input.remarks ?? null,
        },
      });
      // On pass, flip the bundle to "tested" so MTC generation is allowed
      // (R3). On fail, the bundle stays in its prior state — operator may
      // re-test after corrective action.
      if (evaluation.verdict === "pass" && bundle.status !== "tested") {
        await tx.bundle.update({
          where: { bundleNo: input.bundleNo },
          data: { status: "tested" },
        });
      }
      return t;
    });

    await this.audit.record({
      entityType: "mech_test",
      entityId: created.id.toString(),
      action: "create",
      after: {
        bundleNo: created.bundleNo,
        verdict: created.verdict,
        failures: evaluation.failures,
      },
    });

    return {
      id: created.id.toString(),
      bundleNo: created.bundleNo,
      verdict: created.verdict,
      failures: evaluation.failures,
      derivedUtsYsRatio: evaluation.derivedUtsYsRatio,
    };
  }

  listByBundle(bundleNo: string) {
    return this.repo.listByBundle(bundleNo);
  }

  latestForBundle(bundleNo: string) {
    return this.repo.latestForBundle(bundleNo);
  }
}
