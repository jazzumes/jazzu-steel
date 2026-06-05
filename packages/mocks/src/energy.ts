import "./guard.js";
import { CANONICAL_HEATS, type MockHeat } from "./canonical-heats.js";

// Synthetic energy + biomass series for the canonical mock heats.
// The kWh meter is a *totaliser* (monotonic) — what real Modbus 40001
// registers expose. We integrate evenly across each heat's
// heat_start_at → tap_at window so the attribution worker (R5) can
// recover furnace_kwh by subtracting the totaliser at start from the
// totaliser at tap.

export interface MockEnergySample {
  time: string;            // ISO UTC
  plantCode: "SRK" | "PDY" | "LAG";
  meterId: string;         // "if02_kwh", "if01_kwh", "rhf_oil_flow", …
  meterType: "electrical" | "oil" | "biomass";
  value: number;           // totaliser reading
  unit: "kWh" | "L" | "kg";
}

const FURNACE_TO_METER: Record<string, string> = {
  "IF-01": "if01_kwh",
  "IF-02": "if02_kwh",
};

// Stateful baseline per (plant, meter) — accumulates across heats so
// the totaliser stays monotonic over the day. Reset at module load
// (one-shot generator).
const baselines = new Map<string, number>();
function bumpBaseline(key: string, delta: number): { before: number; after: number } {
  const before = baselines.get(key) ?? 100_000; // arbitrary offset to keep numbers realistic
  const after = before + delta;
  baselines.set(key, after);
  return { before, after };
}

// 1-minute granularity. The first sample is at heat_start_at carrying
// the pre-heat totaliser; the last sample is at tap_at carrying the
// post-heat totaliser. attribution = last - first.
function genHeatKwhSeries(h: MockHeat): MockEnergySample[] {
  if (!h.tapAtUtc || h.energyKwh === null || h.energyKwh === 0) return [];
  const meterId = FURNACE_TO_METER[h.furnaceId];
  if (!meterId) return [];
  const startMs = new Date(h.heatStartAtUtc).getTime();
  const endMs = new Date(h.tapAtUtc).getTime();
  const totalMin = Math.max(1, Math.round((endMs - startMs) / 60_000));
  const ratePerMin = h.energyKwh / totalMin;

  const key = `SRK:${meterId}`;
  const { before } = bumpBaseline(key, h.energyKwh);
  const samples: MockEnergySample[] = [];
  for (let i = 0; i <= totalMin; i++) {
    const t = new Date(startMs + i * 60_000);
    samples.push({
      time: t.toISOString(),
      plantCode: h.plantCode,
      meterId,
      meterType: "electrical",
      value: Math.round((before + ratePerMin * i) * 100) / 100,
      unit: "kWh",
    });
  }
  return samples;
}

export function canonicalEnergySamples(): MockEnergySample[] {
  baselines.clear();
  // Process heats in time order so per-meter totalisers stay monotonic.
  const sorted = [...CANONICAL_HEATS].sort(
    (a, b) => new Date(a.heatStartAtUtc).getTime() - new Date(b.heatStartAtUtc).getTime(),
  );
  return sorted.flatMap(genHeatKwhSeries);
}

// Daily biomass entries for the gasifier (one-row-per-day per type).
export interface MockBiomassRow {
  plantCode: "SRK";
  logDate: string;          // YYYY-MM-DD
  biomassType: "rice_husk" | "groundnut_shell" | "sawdust";
  quantityKg: number;
  recordedByEmpId: string;
  weighbridgeSlipNo: string;
}

export const CANONICAL_BIOMASS_LOG: MockBiomassRow[] = [
  { plantCode: "SRK", logDate: "2026-04-22", biomassType: "rice_husk",
    quantityKg: 3200, recordedByEmpId: "EMP-0501", weighbridgeSlipNo: "WB-2026-04221" },
  { plantCode: "SRK", logDate: "2026-04-21", biomassType: "rice_husk",
    quantityKg: 2950, recordedByEmpId: "EMP-0501", weighbridgeSlipNo: "WB-2026-04211" },
];
