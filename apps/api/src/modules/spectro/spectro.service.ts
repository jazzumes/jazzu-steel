import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import type { SpectroIngestPayload } from "@jazzu/shared";
import { rollupVerdict, type ElementStatus } from "@jazzu/domain";
import { SpectroRepository } from "./spectro.repository.js";
import { HeatsService } from "../heats/heats.service.js";
import { GradeSpecsService } from "../grade-specs/grade-specs.service.js";
import { AlertsService } from "../alerts/alerts.service.js";
import { AuditService } from "../../audit/audit.service.js";
import { JazzuDomainError } from "../../errors/domain-error.js";

interface IngestResult {
  id: string;
  heatNo: string | null;
  sampleNo: string;
  verdict: "ok" | "warn" | "out_of_spec";
  unassigned: boolean;
  elements: Array<{ element: string; valuePct: number; status: ElementStatus | null }>;
}

@Injectable()
export class SpectroService {
  constructor(
    private readonly repo: SpectroRepository,
    private readonly heats: HeatsService,
    private readonly specs: GradeSpecsService,
    private readonly alerts: AlertsService,
    private readonly audit: AuditService,
  ) {}

  async ingest(payload: SpectroIngestPayload, sampleStage = "pre_tap"): Promise<IngestResult> {
    // R4: clients cannot supply status/verdict — we ignore any such fields
    // (they're not even on the schema) and compute server-side.
    let grade: string | null = null;
    let plantCode: string | null = null;
    if (payload.heat_no) {
      const heat = await this.heats.getOrFail(payload.heat_no); // 404 if unknown
      grade = heat.gradeTarget;
      plantCode = heat.plantCode;
    }

    const sampledAt = new Date(payload.sampled_at);
    const elementRows: Array<Omit<Prisma.SpectroElementUncheckedCreateInput, "readingId">> = [];
    const evaluated: Array<{ element: string; valuePct: number; status: ElementStatus | null }> = [];
    const statusesForVerdict: ElementStatus[] = [];

    for (const [element, valueRaw] of Object.entries(payload.elements)) {
      const value = Number(valueRaw);
      if (!Number.isFinite(value)) {
        throw new JazzuDomainError(
          "validation_failed",
          `non-numeric value for element ${element}`,
        );
      }
      let status: ElementStatus | null = null;
      let specMin: number | null = null;
      let specMax: number | null = null;
      if (grade) {
        const spec = await this.specs.specFor(grade, element);
        if (spec) {
          status = await this.specs.evaluate(grade, element, value);
          specMin = spec.specMinPct;
          specMax = spec.specMaxPct;
          statusesForVerdict.push(status);
        }
      }
      elementRows.push({
        element,
        valuePct: new Prisma.Decimal(value),
        specMinPct: specMin !== null ? new Prisma.Decimal(specMin) : null,
        specMaxPct: specMax !== null ? new Prisma.Decimal(specMax) : null,
        status,
      });
      evaluated.push({ element, valuePct: value, status });
    }

    // Verdict: only meaningful when we have a heat (and therefore a grade).
    // Unassigned readings get verdict null until they're attached.
    const verdict = grade ? rollupVerdict(statusesForVerdict) : null;

    const reading = await this.repo.createReadingWithElements(
      {
        heatNo: payload.heat_no ?? null,
        sampleNo: payload.sample_no,
        sampleStage,
        sampledAt,
        instrumentId: payload.instrument_id,
        rawFileS3Key: payload.raw_file_s3_key ?? null,
        burns: null,
        ceValue: null,
        verdict,
      },
      elementRows,
    );

    await this.audit.record({
      entityType: "spectro_reading",
      entityId: reading.id.toString(),
      action: "create",
      after: {
        heatNo: reading.heatNo,
        sampleNo: reading.sampleNo,
        verdict: reading.verdict,
        instrumentId: reading.instrumentId,
      },
    });

    // Fire alert on out-of-spec / warn (only if we know the heat).
    if (reading.heatNo && plantCode && verdict === "out_of_spec") {
      const failingEls = evaluated
        .filter((e) => e.status === "fail")
        .map((e) => `${e.element}=${e.valuePct}`)
        .join(", ");
      await this.alerts.raise({
        plantCode,
        kind: "chemistry_out_of_spec",
        severity: "crit",
        entityType: "heat",
        entityId: reading.heatNo,
        summary: `${reading.heatNo} sample ${reading.sampleNo}: ${failingEls}`,
        payload: { readingId: reading.id.toString(), elements: evaluated },
      });
    } else if (reading.heatNo && plantCode && verdict === "warn") {
      await this.alerts.raise({
        plantCode,
        kind: "chemistry_warn",
        severity: "warn",
        entityType: "heat",
        entityId: reading.heatNo,
        summary: `${reading.heatNo} sample ${reading.sampleNo} near spec margin`,
        payload: { readingId: reading.id.toString(), elements: evaluated },
      });
    }

    return {
      id: reading.id.toString(),
      heatNo: reading.heatNo,
      sampleNo: reading.sampleNo,
      verdict: verdict ?? "ok",
      unassigned: !reading.heatNo,
      elements: evaluated,
    };
  }

  async byHeat(heatNo: string) {
    await this.heats.getOrFail(heatNo); // 404 if unknown
    const rows = await this.repo.byHeat(heatNo);
    return rows.map((r) => ({
      id: r.id.toString(),
      sampleNo: r.sampleNo,
      sampleStage: r.sampleStage,
      sampledAt: r.sampledAt,
      instrumentId: r.instrumentId,
      verdict: r.verdict,
      elements: r.elements.map((e) => ({
        element: e.element,
        valuePct: e.valuePct ? Number(e.valuePct) : null,
        specMinPct: e.specMinPct ? Number(e.specMinPct) : null,
        specMaxPct: e.specMaxPct ? Number(e.specMaxPct) : null,
        status: e.status,
      })),
    }));
  }

  async tracker(plantCode: string, take = 100) {
    const rows = await this.repo.recentByPlant(plantCode, take);
    return rows.map((r) => ({
      id: r.id.toString(),
      heatNo: r.heatNo,
      sampleNo: r.sampleNo,
      sampledAt: r.sampledAt,
      verdict: r.verdict,
      furnaceId: r.heat?.furnaceId ?? null,
      gradeTarget: r.heat?.gradeTarget ?? null,
      elements: r.elements.map((e) => ({
        element: e.element,
        valuePct: e.valuePct ? Number(e.valuePct) : null,
        status: e.status,
      })),
    }));
  }
}
