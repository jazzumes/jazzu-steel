import "./guard.js";

// Canonical demo heats (prompt.md §7). The same heat numbers appear in
// prod.md, demo.html, and the seed script so internal demos stay aligned.
//
//   HT-SRK-20260422-007  — healthy Fe500D heat (reference)
//   HT-SRK-20260422-009  — out-of-spec heat (S = 0.047%) for alert demos
//   HT-SRK-20260421-023  — rejected heat (wrong grade dispatched)
//
// Times are stored UTC (R7); the IST equivalents are noted alongside.

export interface MockChargeRow {
  materialType: string;
  weightKg: number;
}

export interface MockBilletRow {
  billetNo: string;
  weightKg: number;
  crossSectionMm: string;
  lengthMm: number;
}

export interface MockBundleRow {
  bundleNo: string;
  bundleWeightKg: number;
  bundleCount: number;
  diameterMm: number;
  lengthM: number;
  grade: string;
  // Bundle's bars come from these billets (M0 simplification: 1 bar per billet).
  fromBilletNos: string[];
}

export interface MockHeat {
  heatNo: string;
  plantCode: "SRK" | "PDY" | "LAG";
  furnaceId: string;
  shiftCode: "A" | "B" | "C";
  operatorEmpId: string;
  gradeTarget: string;
  heatStartAtUtc: string;   // ISO UTC
  tapAtUtc: string | null;  // ISO UTC
  tapWeightKg: number | null;
  tapTempC: number | null;
  tapToTapMin: number | null;
  energyKwh: number | null;
  status: "created" | "charging" | "tapped" | "rejected";
  charges: MockChargeRow[];
  billets: MockBilletRow[];
  bundles: MockBundleRow[];
  // Optional: a chemistry sample, attached at M2; M0 leaves chemistry empty.
}

// Heat 007 — healthy reference. Matches prod.md §5 numbers.
const HEAT_007: MockHeat = {
  heatNo: "HT-SRK-20260422-007",
  plantCode: "SRK",
  furnaceId: "IF-02",
  shiftCode: "B",
  operatorEmpId: "EMP-0421",
  gradeTarget: "Fe500D",
  // 22-Apr-2026 13:34 IST = 08:04 UTC (start)
  heatStartAtUtc: "2026-04-22T08:04:00Z",
  // 22-Apr-2026 14:32 IST = 09:02 UTC (tap)
  tapAtUtc: "2026-04-22T09:02:18Z",
  tapWeightKg: 9820,
  tapTempC: 1612.0,
  tapToTapMin: 58,
  energyKwh: 6742,
  status: "tapped",
  charges: [
    { materialType: "sponge_iron", weightKg: 7500 },
    { materialType: "scrap_hms1",  weightKg: 1800 },
    { materialType: "fe_si",       weightKg: 12   },
    { materialType: "fe_mn",       weightKg: 48   },
    { materialType: "carbon",      weightKg: 22   },
  ],
  billets: [
    { billetNo: "BL-SRK-20260422-031", weightKg: 720, crossSectionMm: "125x125", lengthMm: 6000 },
    { billetNo: "BL-SRK-20260422-032", weightKg: 721, crossSectionMm: "125x125", lengthMm: 6000 },
    { billetNo: "BL-SRK-20260422-033", weightKg: 718, crossSectionMm: "125x125", lengthMm: 6000 },
  ],
  bundles: [
    {
      bundleNo: "BN-SRK-20260422-0412",
      bundleWeightKg: 2098,
      bundleCount: 1,
      diameterMm: 12,
      lengthM: 12,
      grade: "Fe500D",
      fromBilletNos: ["BL-SRK-20260422-033"],
    },
  ],
};

// Heat 009 — sulphur out-of-spec. Used for the M2 alert demo.
const HEAT_009: MockHeat = {
  heatNo: "HT-SRK-20260422-009",
  plantCode: "SRK",
  furnaceId: "IF-02",
  shiftCode: "B",
  operatorEmpId: "EMP-0421",
  gradeTarget: "Fe500D",
  heatStartAtUtc: "2026-04-22T11:10:00Z",
  tapAtUtc: "2026-04-22T12:08:42Z",
  tapWeightKg: 9750,
  tapTempC: 1605.0,
  tapToTapMin: 60,
  energyKwh: 6810,
  status: "tapped",
  charges: [
    { materialType: "sponge_iron", weightKg: 7400 },
    { materialType: "scrap_hms1",  weightKg: 1850 },
    { materialType: "fe_si",       weightKg: 11   },
    { materialType: "fe_mn",       weightKg: 50   },
    { materialType: "carbon",      weightKg: 22   },
  ],
  billets: [
    { billetNo: "BL-SRK-20260422-051", weightKg: 717, crossSectionMm: "125x125", lengthMm: 6000 },
    { billetNo: "BL-SRK-20260422-052", weightKg: 720, crossSectionMm: "125x125", lengthMm: 6000 },
  ],
  bundles: [],   // not bundled — alert fires before downstream
};

// Heat 023 — wrong grade dispatched, rejected after the fact.
const HEAT_023: MockHeat = {
  heatNo: "HT-SRK-20260421-023",
  plantCode: "SRK",
  furnaceId: "IF-01",
  shiftCode: "C",
  operatorEmpId: "EMP-0312",
  gradeTarget: "Fe550",
  heatStartAtUtc: "2026-04-21T19:20:00Z",
  tapAtUtc: "2026-04-21T20:18:00Z",
  tapWeightKg: 9880,
  tapTempC: 1620.0,
  tapToTapMin: 58,
  energyKwh: 6904,
  status: "rejected",
  charges: [
    { materialType: "sponge_iron", weightKg: 7600 },
    { materialType: "scrap_hms1",  weightKg: 1700 },
    { materialType: "fe_si",       weightKg: 14   },
    { materialType: "fe_mn",       weightKg: 60   },
    { materialType: "carbon",      weightKg: 24   },
  ],
  billets: [
    { billetNo: "BL-SRK-20260421-101", weightKg: 720, crossSectionMm: "125x125", lengthMm: 6000 },
  ],
  bundles: [],
};

export const CANONICAL_HEATS: MockHeat[] = [HEAT_007, HEAT_009, HEAT_023];
