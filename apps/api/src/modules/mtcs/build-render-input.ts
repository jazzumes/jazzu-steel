import type { MtcRenderInput } from "@jazzu/mtc-render";
import { DISPLAY_TZ, PLANT_NAMES, type PlantCode } from "@jazzu/shared";
import { MtcsRepository } from "./mtcs.repository.js";
import { BundlesService } from "../bundles/bundles.service.js";
import { MechTestsService } from "../mech-tests/mech-tests.service.js";
import { SpectroService } from "../spectro/spectro.service.js";
import { parseBundleNo } from "@jazzu/domain";

const fmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: DISPLAY_TZ,
  year: "numeric", month: "short", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hour12: false,
});

function ist(d: Date | null | undefined): string {
  if (!d) return "—";
  return fmt.format(d) + " IST";
}

// Composes the render input from the persisted MTC + the bundle/heat
// genealogy. Single hop so both the inline generator and (M5) the
// BullMQ worker re-use exactly the same composition logic.
export async function mtcRenderInputFor(
  mtcNo: string,
  repo: MtcsRepository,
  bundles: BundlesService,
  tests: MechTestsService,
  spectro: SpectroService,
): Promise<MtcRenderInput> {
  const mtc = await repo.findByNo(mtcNo);
  if (!mtc) throw new Error(`mtc ${mtcNo} not found`);

  const bundle = await bundles.getOrFail(mtc.bundleNo);
  const mech = await tests.latestForBundle(mtc.bundleNo);
  if (!mech) throw new Error(`no mech test for bundle ${mtc.bundleNo}`);

  const chemistry = await spectro.byHeat(mtc.heatNo);
  const lastChem = chemistry[0];
  if (!lastChem) throw new Error(`no chemistry for heat ${mtc.heatNo}`);

  const { plantCode } = parseBundleNo(mtc.bundleNo);
  const verifyUrl = `${process.env.MTC_VERIFY_BASE_URL || "http://localhost:3000/verify"}/${mtc.qrToken}`;

  return {
    mtcNo: mtc.mtcNo,
    issuedAt: ist(mtc.createdAt),
    producer: { name: "Pulkit Metals Pvt. Ltd.", bisLicense: "BIS-XXXXX" },
    plant: { code: plantCode, name: PLANT_NAMES[plantCode as PlantCode] ?? plantCode },
    customer: {
      name: mtc.customerName ?? "—",
      po: mtc.customerPo ?? "—",
      challan: mtc.challanNo ?? "—",
    },
    bundle: {
      no: bundle.bundleNo,
      grade: bundle.grade,
      diameterMm: bundle.diameterMm ? Number(bundle.diameterMm) : "—",
      lengthM: bundle.lengthM ? Number(bundle.lengthM) : "—",
      weightKg: bundle.bundleWeightKg ?? "—",
    },
    heat: { no: mtc.heatNo },
    chemistry: {
      sampleNo: lastChem.sampleNo,
      sampledAt: ist(lastChem.sampledAt),
      elements: lastChem.elements.map((e) => ({
        element: e.element,
        value: e.valuePct !== null ? e.valuePct.toFixed(3) : "—",
      })),
    },
    mech: {
      yieldMpa: mech.yieldMpa ? Number(mech.yieldMpa) : "—",
      utsMpa: mech.utsMpa ? Number(mech.utsMpa) : "—",
      utsYsRatio: mech.utsYsRatio ? Number(mech.utsYsRatio).toFixed(3) : "—",
      elongationPct: mech.elongationPct ? Number(mech.elongationPct) : "—",
      bendResult: mech.bendResult ?? "—",
      bendMandrel: mech.bendMandrel ?? "—",
      rebendResult: mech.rebendResult ?? "—",
      rebendMandrel: mech.rebendMandrel ?? "—",
      massPerMKg: mech.massPerMKg ? Number(mech.massPerMKg) : "—",
      massVariationPct: mech.massVariationPct ? Number(mech.massVariationPct) : "—",
    },
    signatory: {
      empId: mtc.signedByEmpId ?? "—",
      signedAt: ist(mtc.signedAt ?? new Date()),
    },
    verifyUrl,
  };
}
