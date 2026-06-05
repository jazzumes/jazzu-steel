// Server-side fetch helper. Used by RSC pages.
// In M5 this becomes an authenticated fetch (OIDC); for now hits anon GET.
//
// In Docker we need TWO URLs:
//   - JAZZU_API_URL_INTERNAL: how the web container reaches the api container
//     (e.g. http://api:3001/api/v1). Used by RSC server-side fetches.
//   - NEXT_PUBLIC_API_URL:    how the browser reaches the api (e.g.
//     http://localhost:3001/api/v1). Used by client components only.

const INTERNAL_URL = process.env.JAZZU_API_URL_INTERNAL
  ?? process.env.NEXT_PUBLIC_API_URL
  ?? "http://localhost:3001/api/v1";

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${INTERNAL_URL}${path}`, { cache: "no-store" });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status} on ${path}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export interface HeatRow {
  heatNo: string;
  plantCode: string;
  furnaceId: string;
  shiftCode: string;
  gradeTarget: string;
  operatorEmpId: string | null;
  heatStartAt: string;
  tapAt: string | null;
  tapWeightKg: number | null;
  energyKwh: string | null;
  status: string;
}

export interface HeatDetail extends HeatRow {
  charges: Array<{
    id: string;
    materialType: string;
    materialLot: string | null;
    weightKg: number;
    addedAt: string;
  }>;
}

export type EnergyAttribution =
  | { heatNo: string; computed: false }
  | {
      heatNo: string;
      computed: true;
      furnaceKwh: number | null;
      kwhPerTonne: number | null;
      rhfOilLitres: number | null;
      biomassKg: number | null;
      millKwh: number | null;
      computedAt: string;
    };

export interface ShiftSummaryRow {
  date: string;
  shiftCode: "A" | "B" | "C";
  heatsCompleted: number;
  totalTappedKg: number;
  totalFurnaceKwh: number;
  kwhPerTonne: number | null;
  biomassKg: number;
  rhfOilLitres: number;
}

export interface MtcRow {
  mtcNo: string;
  bundleNo: string;
  heatNo: string;
  customerName: string | null;
  customerPo: string | null;
  challanNo: string | null;
  status: "queued" | "rendering" | "signed" | "failed";
  pdfS3Key: string | null;
  qrToken: string;
  signedByEmpId: string | null;
  signedAt: string | null;
  failureReason: string | null;
  createdAt: string;
}

export interface VerifyResponse {
  verified: boolean;
  reason?: string;
  mtcNo?: string;
  issuedAt?: string;
  bundleNo?: string;
  heatNo?: string;
  grade?: string;
  diameterMm?: number | null;
  bundleWeightKg?: number | null;
  customerName?: string | null;
}

export interface ChemistryReading {
  id: string;
  sampleNo: string;
  sampleStage: string;
  sampledAt: string;
  instrumentId: string | null;
  verdict: "ok" | "warn" | "out_of_spec" | null;
  elements: Array<{
    element: string;
    valuePct: number | null;
    specMinPct: number | null;
    specMaxPct: number | null;
    status: "ok" | "warn" | "fail" | null;
  }>;
}

export interface TrackerRow {
  id: string;
  heatNo: string | null;
  sampleNo: string;
  sampledAt: string;
  verdict: "ok" | "warn" | "out_of_spec" | null;
  furnaceId: string | null;
  gradeTarget: string | null;
  elements: Array<{ element: string; valuePct: number | null; status: "ok" | "warn" | "fail" | null }>;
}

export interface GenealogyResponse {
  bundleNo: string;
  grade?: string;
  diameterMm?: number | null;
  bundleWeightKg?: number | null;
  chain: Array<{
    bar: { barNo: string; rolledAt: string | null };
    billet: { billetNo: string; castAt: string | null };
    heat: {
      heatNo: string;
      furnaceId: string;
      operatorEmpId: string | null;
      tapAt: string | null;
      gradeTarget: string;
    };
  }>;
}
