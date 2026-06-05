import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { startTestApp, type TestApp } from "./test-app.js";
import { makeClient } from "./http.js";
import { seedPlantsAndSpecs } from "./seed-helpers.js";

let env: TestApp;

// One client per persona — sets x-actor-emp-id + x-actor-role on every request.
function clientAs(role: string, empId = `EMP-${role.toUpperCase()}`) {
  return makeClient(env.url, { defaultActor: empId, defaultRole: role });
}

beforeAll(async () => {
  env = await startTestApp();
  await seedPlantsAndSpecs();
}, 240_000);

afterAll(async () => {
  await env?.cleanup();
});

describe("M5 — RBAC matrix", () => {
  it("operator can create a heat", async () => {
    const op = clientAs("operator", "EMP-0421");
    const r = await op.post<{ heatNo: string }>(
      "/heats",
      { plantCode: "SRK", furnaceId: "IF-02", gradeTarget: "Fe500D", operatorEmpId: "EMP-0421" },
    );
    expect(r.status).toBe(201);
    expect(r.body.heatNo).toMatch(/^HT-SRK-\d{8}-\d{3,}$/);
  });

  it("dispatch CANNOT create a heat (403)", async () => {
    const r = await clientAs("dispatch").post<unknown>(
      "/heats",
      { plantCode: "SRK", furnaceId: "IF-02", gradeTarget: "Fe500D" },
    );
    expect(r.status).toBe(403);
  });

  it("plant_head CANNOT submit a mech test (403)", async () => {
    const r = await clientAs("plant_head").post<unknown>(
      "/mech-tests",
      { bundleNo: "BN-SRK-20260422-0412", testedByEmpId: "X" },
    );
    expect(r.status).toBe(403);
  });

  it("qc_tech CAN submit a mech test (gets past auth — payload may still 422)", async () => {
    const r = await clientAs("qc_tech").post<{ error?: { reason: string } }>(
      "/mech-tests",
      { bundleNo: "BN-SRK-20260422-0412", testedByEmpId: "EMP-0118",
        yieldMpa: 527, utsMpa: 614, elongationPct: 18.4,
        bendResult: "pass", bendMandrel: "3d",
        rebendResult: "pass", rebendMandrel: "5d",
        massPerMKg: 0.888, massVariationPct: -0.3 },
    );
    // 404 (bundle absent) or 422 (bundle exists but not tested-ready) are
    // both fine — the point is "not 403".
    expect(r.status).not.toBe(403);
  });

  it("service principal can ingest energy samples via X-Service-Key", async () => {
    const c = makeClient(env.url);
    const r = await c.post<{ inserted: number }>(
      "/energy/samples",
      {
        edge_site: "srk",
        samples: [{
          time: "2026-04-22T08:04:00Z",
          plantCode: "SRK", meterId: "if02_kwh", meterType: "electrical",
          value: 100_000, unit: "kWh",
        }],
      },
      { serviceKey: "test-edge-key" },
    );
    expect(r.status).toBe(202);
  });

  it("plant_head CANNOT ingest energy samples (no service role) — 403", async () => {
    const r = await clientAs("plant_head").post<unknown>(
      "/energy/samples",
      { edge_site: "srk", samples: [{
        time: "2026-04-22T08:04:00Z", plantCode: "SRK",
        meterId: "if02_kwh", meterType: "electrical", value: 0, unit: "kWh",
      }] },
    );
    expect(r.status).toBe(403);
  });

  it("audit endpoint is admin-only", async () => {
    const op = await clientAs("operator").get<unknown>("/audit");
    expect(op.status).toBe(403);
    const ph = await clientAs("plant_head").get<unknown>("/audit");
    expect(ph.status).toBe(403);
    const admin = await clientAs("admin").get<unknown[]>("/audit");
    expect(admin.status).toBe(200);
  });

  it("group dashboard requires promoter or plant_head", async () => {
    const op = await clientAs("operator").get<unknown>("/dashboards/group?plants=SRK");
    expect(op.status).toBe(403);
    const ph = await clientAs("plant_head").get<unknown[]>("/dashboards/group?plants=SRK");
    expect(ph.status).toBe(200);
    const promoter = await clientAs("promoter").get<unknown[]>("/dashboards/group?plants=SRK");
    expect(promoter.status).toBe(200);
  });

  it("public verify endpoint accepts requests without any credential", async () => {
    // No actor, no service key. Should not 401. (Will 404 since the token
    // is bogus — that proves it reached the handler.)
    const res = await fetch(`${env.url}/verify/no-such-token-xxxx`);
    expect([200, 404]).toContain(res.status);
  });

  it("invalid service key is rejected with 401", async () => {
    const res = await fetch(`${env.url}/energy/samples`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-service-key": "totally-bogus" },
      body: JSON.stringify({ edge_site: "srk", samples: [] }),
    });
    expect(res.status).toBe(401);
  });
});
