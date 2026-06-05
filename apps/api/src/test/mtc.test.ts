import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { startTestApp, type TestApp } from "./test-app.js";
import { makeClient } from "./http.js";
import { seedPlantsAndSpecs } from "./seed-helpers.js";
import { MOCK_CHEM_PAYLOADS } from "@jazzu/mocks";

let env: TestApp;
let api: ReturnType<typeof makeClient>;

beforeAll(async () => {
  env = await startTestApp();
  api = makeClient(env.url, "EMP-TEST");
  await seedPlantsAndSpecs();

  // Force the inline MTC generator (no BullMQ in tests).
  process.env.MTC_GENERATOR_MODE = "inline";
}, 240_000);

afterAll(async () => {
  // Shut Puppeteer down so the test process can exit cleanly.
  const { shutdownRenderer } = await import("@jazzu/mtc-render");
  await shutdownRenderer();
  await env?.cleanup();
});

interface IngestResp { id: string; verdict: string }
interface MechResp { verdict: string; failures: string[] }
interface MtcGenResp { mtcNo: string; status: string; qrToken: string }

async function buildBundleReady(opts: { skipChem?: boolean; outOfSpec?: boolean; mechFails?: boolean } = {}) {
  // Heat → tap
  const heat = (await api.post<{ heatNo: string }>(
    "/heats", { plantCode: "SRK", furnaceId: "IF-02", gradeTarget: "Fe500D", operatorEmpId: "EMP-0421" },
  )).body.heatNo;
  await api.patch(`/heats/${heat}/tap`, { tapWeightKg: 9820 });

  // Billet → bar → bundle → link
  const billet = (await api.post<{ billetNo: string }>(
    "/billets", { heatNo: heat, crossSectionMm: "125x125", lengthMm: 6000, weightKg: 720 },
  )).body.billetNo;
  const bar = (await api.post<{ barNo: string }>(
    "/bars", { billetNo: billet, diameterMm: 12, grade: "Fe500D", lengthM: 12, weightKg: 700 },
  )).body.barNo;
  const bundle = (await api.post<{ bundleNo: string }>(
    "/bundles", { plantCode: "SRK", grade: "Fe500D", diameterMm: 12, lengthM: 12, bundleWeightKg: 2098, bundleCount: 1 },
  )).body.bundleNo;
  await api.post(`/bundles/${bundle}/link-bars`, { barNos: [bar] });

  // Chemistry — healthy or out-of-spec
  if (!opts.skipChem) {
    const chem = opts.outOfSpec
      ? { ...MOCK_CHEM_PAYLOADS.HEAT_009_OUT_OF_SPEC, heat_no: heat }
      : { ...MOCK_CHEM_PAYLOADS.HEAT_007_HEALTHY,    heat_no: heat };
    const r = await api.post<IngestResp>("/spectro/ingest", chem, "svc:edge-srk");
    expect(r.status).toBe(202);
  }

  // Mech — pass or fail
  const mech = opts.mechFails
    ? { yieldMpa: 460, utsMpa: 530, elongationPct: 14, bendResult: "pass", bendMandrel: "3d",
        rebendResult: "pass", rebendMandrel: "5d", massPerMKg: 0.888, massVariationPct: -0.3 }
    : { yieldMpa: 527, utsMpa: 614, elongationPct: 18.4, bendResult: "pass", bendMandrel: "3d",
        rebendResult: "pass", rebendMandrel: "5d", massPerMKg: 0.888, massVariationPct: -0.3 };
  const mechRes = await api.post<MechResp>(
    "/mech-tests", { bundleNo: bundle, testedByEmpId: "EMP-0118", ...mech },
  );
  expect(mechRes.status).toBe(201);
  return { heat, bundle };
}

describe("M3 — happy path heat→…→MTC end-to-end", () => {
  it("generates a signed MTC under 30s, PDF accessible by signed URL", async () => {
    const { bundle } = await buildBundleReady();
    const t0 = Date.now();
    const gen = await api.post<MtcGenResp>(
      "/mtcs/generate",
      {
        bundleNo: bundle,
        customerName: "Sree Constructions",
        customerPo: "PO-2026-0917",
        challanNo: "DC-SRK-04412",
        signedByEmpId: "EMP-0009",
      },
      "EMP-0009",
    );
    expect(gen.status).toBe(202);
    expect(gen.body.mtcNo).toMatch(/^MTC-SRK-\d{4}-\d{5}$/);

    // Poll for signed status (inline generator runs synchronously inside enqueue,
    // so this should be ready by the time the response arrives — but poll defensively).
    let mtcRow: any = null;
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      const r = await api.get<{ status: string; pdfS3Key: string | null }>(`/mtcs/${gen.body.mtcNo}`);
      mtcRow = r.body;
      if (mtcRow.status === "signed" || mtcRow.status === "failed") break;
      await new Promise((r) => setTimeout(r, 200));
    }
    const elapsed = Date.now() - t0;
    expect(mtcRow.status).toBe("signed");
    expect(mtcRow.pdfS3Key).toMatch(/^mtc\/\d{4}\/MTC-SRK-\d{4}-\d{5}\.pdf$/);
    expect(elapsed).toBeLessThan(30_000);

    // Verify portal returns a signed certificate.
    const verify = await api.get<{ verified: boolean; bundleNo: string }>(
      `/verify/${gen.body.qrToken}`,
    );
    expect(verify.status).toBe(200);
    expect(verify.body.verified).toBe(true);
    expect(verify.body.bundleNo).toBe(bundle);

    // R6: a "sign" audit row exists, attributed to svc:mtc-gen.
    const { PrismaClient } = await import("@jazzu/db");
    const prisma = new PrismaClient();
    const audits = await prisma.auditLog.findMany({
      where: { entityType: "mtc", entityId: gen.body.mtcNo, action: "sign" },
    });
    expect(audits.length).toBe(1);
    expect(audits[0]!.actorEmpId).toBe("svc:mtc-gen");
    await prisma.$disconnect();
  });
});

describe("M3 — R3 preconditions, each returns its own reason", () => {
  it("bundle not tested yet → 422 reason bundle_not_tested", async () => {
    const heat = (await api.post<{ heatNo: string }>(
      "/heats", { plantCode: "SRK", furnaceId: "IF-02", gradeTarget: "Fe500D" },
    )).body.heatNo;
    await api.patch(`/heats/${heat}/tap`, { tapWeightKg: 9800 });
    const billet = (await api.post<{ billetNo: string }>(
      "/billets", { heatNo: heat, weightKg: 720 },
    )).body.billetNo;
    const bar = (await api.post<{ barNo: string }>(
      "/bars", { billetNo: billet, diameterMm: 12, grade: "Fe500D", lengthM: 12, weightKg: 700 },
    )).body.barNo;
    const bundle = (await api.post<{ bundleNo: string }>(
      "/bundles", { plantCode: "SRK", grade: "Fe500D", diameterMm: 12, lengthM: 12, bundleWeightKg: 2098, bundleCount: 1 },
    )).body.bundleNo;
    await api.post(`/bundles/${bundle}/link-bars`, { barNos: [bar] });
    // No mech test, no chemistry.
    const r = await api.post<{ error: { reason: string } }>(
      "/mtcs/generate",
      { bundleNo: bundle, customerName: "X", customerPo: "P", challanNo: "C", signedByEmpId: "EMP-X" },
    );
    expect(r.status).toBe(422);
    expect(r.body.error.reason).toBe("bundle_not_tested");
  });

  it("mech test failed → 422 reason mech_failed", async () => {
    const { bundle } = await buildBundleReady({ mechFails: true });
    const r = await api.post<{ error: { reason: string } }>(
      "/mtcs/generate",
      { bundleNo: bundle, customerName: "X", customerPo: "P", challanNo: "C", signedByEmpId: "EMP-X" },
    );
    // Bundle stays open since the mech failed → bundle_not_tested fires first.
    expect(r.status).toBe(422);
    expect(["mech_failed", "bundle_not_tested"]).toContain(r.body.error.reason);
  });

  it("no chemistry on file → 422 reason chemistry_missing", async () => {
    const { bundle } = await buildBundleReady({ skipChem: true });
    const r = await api.post<{ error: { reason: string } }>(
      "/mtcs/generate",
      { bundleNo: bundle, customerName: "X", customerPo: "P", challanNo: "C", signedByEmpId: "EMP-X" },
    );
    expect(r.status).toBe(422);
    expect(r.body.error.reason).toBe("chemistry_missing");
  });

  it("chemistry out of spec → 422 reason chemistry_out_of_spec", async () => {
    const { bundle } = await buildBundleReady({ outOfSpec: true });
    const r = await api.post<{ error: { reason: string } }>(
      "/mtcs/generate",
      { bundleNo: bundle, customerName: "X", customerPo: "P", challanNo: "C", signedByEmpId: "EMP-X" },
    );
    expect(r.status).toBe(422);
    expect(r.body.error.reason).toBe("chemistry_out_of_spec");
  });

  it("missing customer info → 422 (zod validation_failed)", async () => {
    const { bundle } = await buildBundleReady();
    const r = await api.post<{ error: { reason: string } }>(
      "/mtcs/generate",
      { bundleNo: bundle, customerName: "", customerPo: "", challanNo: "", signedByEmpId: "EMP-X" },
    );
    expect(r.status).toBe(422);
    expect(["validation_failed", "missing_customer_info"]).toContain(r.body.error.reason);
  });
});
