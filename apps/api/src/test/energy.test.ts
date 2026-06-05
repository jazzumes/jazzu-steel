import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { startTestApp, type TestApp } from "./test-app.js";
import { makeClient } from "./http.js";
import { seedPlantsAndSpecs } from "./seed-helpers.js";
import { canonicalEnergySamples } from "@jazzu/mocks";

let env: TestApp;
let api: ReturnType<typeof makeClient>;

beforeAll(async () => {
  env = await startTestApp();
  api = makeClient(env.url, "EMP-TEST");
  await seedPlantsAndSpecs();
}, 240_000);

afterAll(async () => {
  await env?.cleanup();
});

describe("M4 — energy ingest + R5 attribution", () => {
  it("ingests samples in bulk (Timescale hypertable accepts createMany)", async () => {
    // Subset of canonical samples — small to keep the test fast.
    const samples = canonicalEnergySamples()
      .filter((s) => s.meterId === "if02_kwh")
      .slice(0, 30);
    const r = await api.post<{ received: number; inserted: number }>(
      "/energy/samples", { edge_site: "srk", samples }, "svc:edge-srk",
    );
    expect(r.status).toBe(202);
    expect(r.body.received).toBe(samples.length);
    expect(r.body.inserted).toBeGreaterThan(0);
  });

  it("R5: kwh_per_tonne = furnace_kwh / (tap_weight_kg / 1000), worker computes server-side", async () => {
    // Build heat with known windows: start 08:04Z, tap 09:02:18Z, weight 9820 kg.
    // Then ingest totaliser samples that span the window with delta 6742 kWh.
    const startUtc = "2026-04-22T08:04:00Z";
    const tapUtc   = "2026-04-22T09:02:18Z";
    const heat = (await api.post<{ heatNo: string; furnaceId: string }>(
      "/heats",
      { plantCode: "SRK", furnaceId: "IF-02", gradeTarget: "Fe500D", heatStartAt: startUtc },
    )).body;
    await api.patch(`/heats/${heat.heatNo}/tap`,
      { tapAt: tapUtc, tapWeightKg: 9820 });

    // Bracket samples (start = 100000, end = 106742 → delta 6742)
    const samples = [
      { time: startUtc, plantCode: "SRK", meterId: "if02_kwh",
        meterType: "electrical", value: 100_000, unit: "kWh" },
      { time: tapUtc,   plantCode: "SRK", meterId: "if02_kwh",
        meterType: "electrical", value: 106_742, unit: "kWh" },
    ];
    const ingest = await api.post<{ inserted: number }>(
      "/energy/samples", { edge_site: "srk", samples }, "svc:edge-srk",
    );
    expect(ingest.status).toBe(202);
    expect(ingest.body.inserted).toBe(2);

    // Run the attribution worker logic directly (avoids pulling in BullMQ).
    const { attributeHeat } = await import("../../../worker/src/energy-worker.js");
    const result = await attributeHeat(heat.heatNo);
    expect(result.written).toBe(true);
    expect(result.furnaceKwh).toBeCloseTo(6742, 2);
    // 6742 / 9.82 = 686.56
    expect(result.kwhPerTonne).toBeCloseTo(686.56, 1);

    // Read back via API
    const got = await api.get<{ computed: boolean; furnaceKwh: number; kwhPerTonne: number }>(
      `/energy/heat/${heat.heatNo}`,
    );
    expect(got.status).toBe(200);
    expect(got.body.computed).toBe(true);
    expect(got.body.kwhPerTonne).toBeCloseTo(686.56, 1);

    // R6: an attribution-update audit row exists from svc:energy-attrib.
    const { PrismaClient } = await import("@jazzu/db");
    const prisma = new PrismaClient();
    const audits = await prisma.auditLog.findMany({
      where: { entityType: "heat", entityId: heat.heatNo, actorEmpId: "svc:energy-attrib" },
    });
    expect(audits.length).toBeGreaterThanOrEqual(1);
    await prisma.$disconnect();
  });

  it("attribution returns null (no write) when no samples cover the window", async () => {
    const heat = (await api.post<{ heatNo: string }>(
      "/heats",
      { plantCode: "SRK", furnaceId: "IF-02", gradeTarget: "Fe500D",
        heatStartAt: "2026-04-23T01:00:00Z" },
    )).body;
    await api.patch(`/heats/${heat.heatNo}/tap`,
      { tapAt: "2026-04-23T02:00:00Z", tapWeightKg: 9000 });
    const { attributeHeat } = await import("../../../worker/src/energy-worker.js");
    const r = await attributeHeat(heat.heatNo);
    expect(r.written).toBe(false);
  });

  it("biomass log enforces the daily-per-plant unique constraint", async () => {
    const ok = await api.post<{ id: string }>(
      "/biomass-log",
      {
        plantCode: "SRK", logDate: "2026-04-22", biomassType: "rice_husk",
        quantityKg: 3200, recordedByEmpId: "EMP-0501",
      },
    );
    expect(ok.status).toBe(201);
    const dup = await api.post<{ error: { reason: string } }>(
      "/biomass-log",
      {
        plantCode: "SRK", logDate: "2026-04-22", biomassType: "rice_husk",
        quantityKg: 100, recordedByEmpId: "EMP-0501",
      },
    );
    expect(dup.status).toBe(422);
    expect(dup.body.error.reason).toBe("validation_failed");
  });
});

describe("M4 — R8 (no PLC writes from cloud)", () => {
  it("there is no Modbus write endpoint exposed by the API", async () => {
    // Sanity: anything that even sounds like it should 404.
    for (const path of ["/energy/write", "/modbus/write", "/plc/write"]) {
      const r = await api.post<unknown>(path, {});
      expect([404, 405]).toContain(r.status);
    }
  });
});
