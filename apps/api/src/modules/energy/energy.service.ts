import { Injectable } from "@nestjs/common";
import { Prisma } from "@jazzu/db";
import type { EnergyIngestPayload } from "@jazzu/shared";
import { consumptionInWindow, kwhPerTonne } from "@jazzu/domain";
import { EnergyRepository } from "./energy.repository.js";
import { HeatsService } from "../heats/heats.service.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../../audit/audit.service.js";
import { JazzuDomainError } from "../../errors/domain-error.js";

// Maps furnaceId -> kWh meter id. Hard-coded for v1 (Pulkit has IF-01
// and IF-02 on each plant). spec.md §4.2 says this comes from the edge
// meters.yaml config; in cloud we just need a lookup. Make this a DB
// table when a third furnace appears.
const FURNACE_METER: Record<string, string> = {
  "IF-01": "if01_kwh",
  "IF-02": "if02_kwh",
};

@Injectable()
export class EnergyService {
  constructor(
    private readonly repo: EnergyRepository,
    private readonly heats: HeatsService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // High-volume path. We deliberately do NOT write a per-row audit
  // (60s × 3 meters × 3 plants = 12,960 rows/day). Edge mutations are
  // attributed at the batch level via the actor header (svc:edge-srk).
  async ingest(payload: EnergyIngestPayload) {
    const rows: Prisma.EnergySampleUncheckedCreateInput[] = payload.samples.map((s) => ({
      time: new Date(s.time),
      plantCode: s.plantCode,
      meterId: s.meterId,
      meterType: s.meterType,
      value: new Prisma.Decimal(s.value),
      unit: s.unit,
      quality: s.quality ?? "ok",
    }));
    const result = await this.repo.insertSamples(rows);
    return { received: payload.samples.length, inserted: result.count };
  }

  // Used by the heat detail page. Returns the persisted attribution
  // (computed by the worker every 60s) — never recomputes on the read
  // path so we don't double-count under load.
  async forHeat(heatNo: string) {
    await this.heats.getOrFail(heatNo);
    const row = await this.repo.attributionForHeat(heatNo);
    if (!row) return { heatNo, computed: false } as const;
    return {
      heatNo,
      computed: true,
      furnaceKwh: row.furnaceKwh ? Number(row.furnaceKwh) : null,
      kwhPerTonne: row.kwhPerTonne ? Number(row.kwhPerTonne) : null,
      rhfOilLitres: row.rhfOilLitres ? Number(row.rhfOilLitres) : null,
      biomassKg: row.biomassKg ? Number(row.biomassKg) : null,
      millKwh: row.millKwh ? Number(row.millKwh) : null,
      computedAt: row.computedAt,
    } as const;
  }

  // R5 attribution. Pure logic — re-used by the worker. Returns the
  // computed numbers; caller persists. If the meter has no samples
  // inside the heat's window, returns null and the row stays unwritten
  // until samples land (worker re-runs on schedule).
  async computeAttributionFor(heatNo: string): Promise<{
    furnaceKwh: number | null; kwhPerTonneVal: number | null;
  }> {
    const heat = await this.heats.getOrFail(heatNo);
    if (!heat.tapAt || !heat.tapWeightKg) {
      throw new JazzuDomainError(
        "heat_invalid_status_for_op",
        `heat ${heatNo} is not tapped — cannot attribute energy`,
      );
    }
    const meterId = FURNACE_METER[heat.furnaceId];
    if (!meterId) return { furnaceKwh: null, kwhPerTonneVal: null };

    const raw = await this.repo.samplesInWindow(meterId, heat.heatStartAt, heat.tapAt);
    const series = raw.map((r) => ({ time: r.time, value: Number(r.value) }));
    const kwh = consumptionInWindow(series, heat.heatStartAt, heat.tapAt);
    if (kwh === null) return { furnaceKwh: null, kwhPerTonneVal: null };

    const kwhPerT = kwhPerTonne({ furnaceKwh: kwh, tapWeightKg: heat.tapWeightKg });
    return { furnaceKwh: kwh, kwhPerTonneVal: kwhPerT };
  }

  // Worker entrypoint. Recomputes the attribution row for `heatNo`,
  // writes audit from the current actor (worker sets it to
  // svc:energy-attrib via runWithActor()).
  async runAttribution(heatNo: string) {
    const { furnaceKwh, kwhPerTonneVal } = await this.computeAttributionFor(heatNo);
    if (furnaceKwh === null) return { heatNo, written: false } as const;

    await this.repo.upsertAttribution({
      heatNo,
      furnaceKwh: new Prisma.Decimal(furnaceKwh),
      kwhPerTonne: new Prisma.Decimal(kwhPerTonneVal!),
      rhfOilLitres: null,
      biomassKg: null,
      millKwh: null,
    });
    await this.audit.record({
      entityType: "heat",
      entityId: heatNo,
      action: "update",
      after: { attribution: { furnaceKwh, kwhPerTonne: kwhPerTonneVal } },
    });
    return { heatNo, written: true, furnaceKwh, kwhPerTonne: kwhPerTonneVal } as const;
  }

  // Recently tapped heats — used by the worker to re-attribute on a
  // rolling window (handles late-arriving samples).
  recentTappedHeats(takeMinutes = 240) {
    const since = new Date(Date.now() - takeMinutes * 60_000);
    return this.prisma.heat.findMany({
      where: { status: "tapped", tapAt: { gte: since } },
      orderBy: { tapAt: "desc" },
      take: 200,
    });
  }
}
