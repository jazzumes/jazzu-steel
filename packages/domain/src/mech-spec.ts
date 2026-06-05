// IS 1786 mechanical evaluation. Pure-TS, server-side only — clients
// never set the verdict (parallel to R4 for chemistry).

export interface MechSpec {
  yieldMinMpa: number | null;
  utsMinMpa: number | null;
  utsYsRatioMin: number | null;
  elongationMinPct: number | null;
  bendMandrel: string | null;       // "3d", "4d", "5d"
  rebendMandrel: string | null;
}

export interface MechMeasurement {
  yieldMpa: number | null;
  utsMpa: number | null;
  utsYsRatio?: number | null;       // optional — derived if absent and yield+uts present
  elongationPct: number | null;
  bendResult: "pass" | "fail" | null;
  bendMandrel: string | null;
  rebendResult: "pass" | "fail" | null;
  rebendMandrel: string | null;
}

export interface MechEvaluation {
  verdict: "pass" | "fail";
  failures: string[];               // ["yield_below_min", "elongation_below_min", "bend_failed", …]
  derivedUtsYsRatio: number | null;
}

export function evaluateMech(m: MechMeasurement, spec: MechSpec): MechEvaluation {
  const failures: string[] = [];
  const ratio = m.utsYsRatio ?? (m.yieldMpa && m.utsMpa ? m.utsMpa / m.yieldMpa : null);

  if (spec.yieldMinMpa !== null && (m.yieldMpa === null || m.yieldMpa < spec.yieldMinMpa)) {
    failures.push("yield_below_min");
  }
  if (spec.utsMinMpa !== null && (m.utsMpa === null || m.utsMpa < spec.utsMinMpa)) {
    failures.push("uts_below_min");
  }
  if (spec.utsYsRatioMin !== null && (ratio === null || ratio < spec.utsYsRatioMin)) {
    failures.push("uts_ys_ratio_below_min");
  }
  if (spec.elongationMinPct !== null && (m.elongationPct === null || m.elongationPct < spec.elongationMinPct)) {
    failures.push("elongation_below_min");
  }
  if (m.bendResult !== "pass") failures.push("bend_failed");
  if (m.rebendResult !== "pass") failures.push("rebend_failed");
  // Mandrel size is informational — operator chooses from spec, we only
  // record. We don't enforce equality with spec.bendMandrel because
  // some QA labs use a stricter mandrel than required.

  return {
    verdict: failures.length === 0 ? "pass" : "fail",
    failures,
    derivedUtsYsRatio: ratio !== null ? Math.round(ratio * 1000) / 1000 : null,
  };
}
