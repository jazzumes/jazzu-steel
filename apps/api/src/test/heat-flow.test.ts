import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { startTestApp, type TestApp } from "./test-app.js";
import { makeClient } from "./http.js";

let env: TestApp;
let api: ReturnType<typeof makeClient>;

beforeAll(async () => {
  env = await startTestApp();
  api = makeClient(env.url, "EMP-TEST");

  // Plants + grade_specs must exist (FK + R4 evaluation).
  const { seedPlantsAndSpecs } = await import("./seed-helpers.js");
  await seedPlantsAndSpecs();
}, 180_000);

afterAll(async () => {
  await env?.cleanup();
});

describe("M1 happy path — heat → charge → tap → billet → bar → bundle → genealogy", () => {
  let heatNo: string;
  let billetNo: string;
  let barNo: string;
  let bundleNo: string;

  it("creates a heat (R1: server-generated heat_no)", async () => {
    const r = await api.post<{ heatNo: string; status: string; shiftCode: string }>(
      "/heats",
      { plantCode: "SRK", furnaceId: "IF-02", gradeTarget: "Fe500D", operatorEmpId: "EMP-0421" },
    );
    expect(r.status).toBe(201);
    expect(r.body.heatNo).toMatch(/^HT-SRK-\d{8}-\d{3,}$/);
    expect(r.body.status).toBe("created");
    expect(["A", "B", "C"]).toContain(r.body.shiftCode);
    heatNo = r.body.heatNo;
  });

  it("adds charge — bumps status to charging, writes audit row", async () => {
    const r = await api.patch<{ heat: { status: string } }>(
      `/heats/${heatNo}/charge`,
      { materialType: "sponge_iron", weightKg: 7500 },
    );
    expect(r.status).toBe(200);
    expect(r.body.heat.status).toBe("charging");
  });

  it("taps the heat", async () => {
    const r = await api.patch<{ status: string; tapWeightKg: number; tapAt: string }>(
      `/heats/${heatNo}/tap`,
      { tapWeightKg: 9820, tapTempC: 1612, tapToTapMin: 58, energyKwh: 6742 },
    );
    expect(r.status).toBe(200);
    expect(r.body.status).toBe("tapped");
    expect(r.body.tapWeightKg).toBe(9820);
    expect(r.body.tapAt).toBeTruthy();
  });

  it("casts a billet from the tapped heat", async () => {
    const r = await api.post<{ billetNo: string; status: string }>(
      "/billets",
      { heatNo, crossSectionMm: "125x125", lengthMm: 6000, weightKg: 720 },
    );
    expect(r.status).toBe(201);
    expect(r.body.billetNo).toMatch(/^BL-SRK-\d{8}-\d{3,}$/);
    billetNo = r.body.billetNo;
  });

  it("rolls a bar from the billet", async () => {
    const r = await api.post<{ barNo: string }>(
      "/bars",
      { billetNo, diameterMm: 12, grade: "Fe500D", lengthM: 12, weightKg: 700, millLine: "M1" },
    );
    expect(r.status).toBe(201);
    expect(r.body.barNo).toMatch(/^BR-SRK-\d{8}-\d{3,}$/);
    barNo = r.body.barNo;
  });

  it("creates a bundle and links the bar (R2: bundle becomes bundled only after a bar is linked)", async () => {
    const create = await api.post<{ bundleNo: string; status: string }>(
      "/bundles",
      {
        plantCode: "SRK", grade: "Fe500D", diameterMm: 12, lengthM: 12,
        bundleWeightKg: 2098, bundleCount: 1,
      },
    );
    expect(create.status).toBe(201);
    expect(create.body.status).toBe("open"); // R2: not "bundled" until a bar is linked
    bundleNo = create.body.bundleNo;
    expect(bundleNo).toMatch(/^BN-SRK-\d{8}-\d{4,}$/);

    const link = await api.post<{ status: string }>(
      `/bundles/${bundleNo}/link-bars`,
      { barNos: [barNo] },
    );
    expect(link.status).toBe(201);
    expect(link.body.status).toBe("bundled");
  });

  it("bundle genealogy returns the full chain", async () => {
    const r = await api.get<{ bundleNo: string; chain: Array<{ bar: any; billet: any; heat: any }> }>(
      `/bundles/${bundleNo}/genealogy`,
    );
    expect(r.status).toBe(200);
    expect(r.body.chain).toHaveLength(1);
    expect(r.body.chain[0]!.bar.barNo).toBe(barNo);
    expect(r.body.chain[0]!.billet.billetNo).toBe(billetNo);
    expect(r.body.chain[0]!.heat.heatNo).toBe(heatNo);
  });

  it("R6: every mutation wrote an audit row", async () => {
    const { PrismaClient } = await import("@jazzu/db");
    const prisma = new PrismaClient();
    const heatAudit = await prisma.auditLog.findMany({ where: { entityType: "heat", entityId: heatNo } });
    expect(heatAudit.length).toBeGreaterThanOrEqual(3); // create + charge + tap
    expect(heatAudit.every((r) => r.actorEmpId === "EMP-TEST")).toBe(true);
    await prisma.$disconnect();
  });
});

describe("M1 failure paths", () => {
  let heatNo: string;

  beforeAll(async () => {
    const r = await api.post<{ heatNo: string }>(
      "/heats",
      { plantCode: "SRK", furnaceId: "IF-01", gradeTarget: "Fe500" },
    );
    heatNo = r.body.heatNo;
    await api.patch(`/heats/${heatNo}/tap`, { tapWeightKg: 9700 });
  });

  it("R1: a second tap returns 422 with reason heat_already_tapped", async () => {
    const r = await api.patch<{ error: { reason: string } }>(
      `/heats/${heatNo}/tap`,
      { tapWeightKg: 9700 },
    );
    expect(r.status).toBe(422);
    expect(r.body.error.reason).toBe("heat_already_tapped");
  });

  it("R1: charge after tap returns 422 with reason heat_invalid_status_for_op", async () => {
    const r = await api.patch<{ error: { reason: string } }>(
      `/heats/${heatNo}/charge`,
      { materialType: "fe_si", weightKg: 10 },
    );
    expect(r.status).toBe(422);
    expect(r.body.error.reason).toBe("heat_invalid_status_for_op");
  });

  it("R2: rolling a bar against a missing billet returns 422 reason orphan_bar", async () => {
    const r = await api.post<{ error: { reason: string } }>(
      "/bars",
      { billetNo: "BL-SRK-20260101-999", diameterMm: 12, grade: "Fe500", lengthM: 12, weightKg: 700 },
    );
    expect(r.status).toBe(422);
    expect(r.body.error.reason).toBe("orphan_bar");
  });

  it("404: unknown heat returns reason heat_not_found", async () => {
    const r = await api.get<{ error: { reason: string } }>("/heats/HT-SRK-19000101-001");
    expect(r.status).toBe(404);
    expect(r.body.error.reason).toBe("heat_not_found");
  });

  it("401: mutation without x-actor-emp-id is rejected", async () => {
    const res = await fetch(`${env.url}/heats`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plantCode: "SRK", furnaceId: "IF-01", gradeTarget: "Fe500" }),
    });
    expect(res.status).toBe(401);
  });
});
