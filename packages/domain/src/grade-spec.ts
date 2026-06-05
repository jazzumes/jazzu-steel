// R4 — grade spec evaluation. Server-side only; clients never set status.
// Spec ranges come from the grade_specs seed table (passed in here),
// never hard-coded. We expose a pure evaluator the API + workers share.

export type ElementStatus = "ok" | "warn" | "fail";

export interface ElementSpec {
  element: string;
  specMinPct: number | null;
  specMaxPct: number | null;
  warnMarginPct: number | null;
}

export function evaluateElement(value: number, spec: ElementSpec): ElementStatus {
  const { specMinPct, specMaxPct, warnMarginPct } = spec;
  if (specMinPct !== null && value < specMinPct) return "fail";
  if (specMaxPct !== null && value > specMaxPct) return "fail";
  if (warnMarginPct !== null) {
    if (specMaxPct !== null && value > specMaxPct - warnMarginPct) return "warn";
    if (specMinPct !== null && value < specMinPct + warnMarginPct) return "warn";
  }
  return "ok";
}

export type ReadingVerdict = "ok" | "warn" | "out_of_spec";

export function rollupVerdict(statuses: readonly ElementStatus[]): ReadingVerdict {
  if (statuses.includes("fail")) return "out_of_spec";
  if (statuses.includes("warn")) return "warn";
  return "ok";
}
