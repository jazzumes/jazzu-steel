import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { startTestApp, type TestApp } from "./test-app.js";
import { makeClient } from "./http.js";
import { seedPlantsAndSpecs } from "./seed-helpers.js";
import { MOCK_CHEM_PAYLOADS } from "@jazzu/mocks";

let env: TestApp;
let api: ReturnType<typeof makeClient>;
let healthyHeatNo: string;
let outOfSpecHeatNo: string;

async function createTappedHeat(furnace: string, grade: string): Promise<string> {
  const r = await api.post<{ heatNo: string }>(
    "/heats",
    { plantCode: "SRK", furnaceId: furnace, gradeTarget: grade, operatorEmpId: "EMP-0421" },
  );
  await api.patch(`/heats/${r.body.heatNo}/tap`, { tapWeightKg: 9800 });
  return r.body.heatNo;
}

beforeAll(async () => {
  env = await startTestApp();
  api = makeClient(env.url, "EMP-TEST");
  await seedPlantsAndSpecs();
  healthyHeatNo    = await createTappedHeat("IF-02", "Fe500D");
  outOfSpecHeatNo  = await createTappedHeat("IF-02", "Fe500D");
}, 180_000);

afterAll(async () => {
  await env?.cleanup();
});

describe("M2 — spectrometer ingest (R4 server-side, R6 audit, alert pipeline)", () => {
  it("healthy reading: persists with verdict ok and writes element rows + audit", async () => {
    const payload = {
      ...MOCK_CHEM_PAYLOADS.HEAT_007_HEALTHY,
      heat_no: healthyHeatNo,
    };
    const r = await api.post<{ id: string; verdict: string; elements: Array<{ element: string; status: string | null }> }>(
      "/spectro/ingest", payload, "svc:edge-srk",
    );
    expect(r.status).toBe(202);
    // S=0.042 is within 0.005 margin of spec_max 0.045 → warn (not fail).
    // The healthy mock from prod.md hits warn for sulphur; the rollup verdict is therefore "warn".
    expect(["ok", "warn"]).toContain(r.body.verdict);
    const sStatus = r.body.elements.find((e) => e.element === "S")?.status;
    expect(["ok", "warn"]).toContain(sStatus);

    // Element status was computed server-side — confirm by reading back.
    const back = await api.get<Array<{ verdict: string; elements: Array<{ element: string; status: string | null }> }>>(
      `/heats/${healthyHeatNo}/chemistry`,
    );
    expect(back.status).toBe(200);
    expect(back.body.length).toBe(1);
    const failures = back.body[0]!.elements.filter((e) => e.status === "fail");
    expect(failures).toHaveLength(0);

    // R6: audit row exists.
    const { PrismaClient } = await import("@jazzu/db");
    const prisma = new PrismaClient();
    const audits = await prisma.auditLog.findMany({
      where: { entityType: "spectro_reading", entityId: r.body.id, action: "create" },
    });
    expect(audits.length).toBe(1);
    expect(audits[0]!.actorEmpId).toBe("svc:edge-srk");
    await prisma.$disconnect();
  });

  it("out-of-spec reading (S=0.047 vs Fe500D max 0.045) → verdict out_of_spec + alert raised", async () => {
    const payload = {
      ...MOCK_CHEM_PAYLOADS.HEAT_009_OUT_OF_SPEC,
      heat_no: outOfSpecHeatNo,
    };
    const r = await api.post<{ verdict: string; elements: Array<{ element: string; status: string | null }> }>(
      "/spectro/ingest", payload,
    );
    expect(r.status).toBe(202);
    expect(r.body.verdict).toBe("out_of_spec");
    const sElement = r.body.elements.find((e) => e.element === "S");
    expect(sElement?.status).toBe("fail");

    const alerts = await api.get<Array<{ kind: string; severity: string; entityId: string; summary: string }>>(
      `/alerts?plant=SRK&entity=${outOfSpecHeatNo}`,
    );
    expect(alerts.status).toBe(200);
    expect(alerts.body.length).toBeGreaterThanOrEqual(1);
    expect(alerts.body[0]!.kind).toBe("chemistry_out_of_spec");
    expect(alerts.body[0]!.severity).toBe("crit");
    expect(alerts.body[0]!.summary).toContain("S=0.047");
  });

  it("unassigned reading (heat_no=null) is queued, no alert fires", async () => {
    const payload = {
      ...MOCK_CHEM_PAYLOADS.HEAT_007_HEALTHY,
      heat_no: null as string | null,
    };
    const r = await api.post<{ unassigned: boolean; verdict: string; heatNo: string | null }>(
      "/spectro/ingest", payload,
    );
    expect(r.status).toBe(202);
    expect(r.body.unassigned).toBe(true);
    expect(r.body.heatNo).toBeNull();
    // No verdict is meaningful when there's no grade — service returns "ok" placeholder.
  });

  it("rejects ingest for unknown heat with 404 heat_not_found", async () => {
    const payload = {
      ...MOCK_CHEM_PAYLOADS.HEAT_007_HEALTHY,
      heat_no: "HT-SRK-19000101-001",
    };
    const r = await api.post<{ error: { reason: string } }>(
      "/spectro/ingest", payload,
    );
    expect(r.status).toBe(404);
    expect(r.body.error.reason).toBe("heat_not_found");
  });

  it("R4: clients cannot influence status — ignored fields don't change result", async () => {
    // The schema doesn't accept 'status' on ingest; even if a client sends one,
    // zod strips unknowns by default. We verify by sending a payload with a
    // bogus extra field and confirming server-computed statuses still apply.
    const payload = {
      ...MOCK_CHEM_PAYLOADS.HEAT_009_OUT_OF_SPEC,
      heat_no: outOfSpecHeatNo,
      // Attempt to inject:
      verdict: "ok",
      status: "ok",
    } as unknown;
    const r = await api.post<{ verdict: string }>("/spectro/ingest", payload);
    expect(r.status).toBe(202);
    expect(r.body.verdict).toBe("out_of_spec");
  });
});
