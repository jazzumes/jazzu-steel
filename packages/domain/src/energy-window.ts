// R5 helper: given a stream of totaliser samples and a [start, end] window,
// return the consumption inside the window.
//
// Real meters expose a monotonic totaliser. Consumption between t0 and t1
// is simply value(t1) - value(t0). We pick the closest sample at or
// before each boundary; if the boundary is outside the available data
// we linearly interpolate (or return null if both endpoints are missing).

export interface TotaliserSample {
  time: Date;
  value: number;
}

export function consumptionInWindow(
  samples: readonly TotaliserSample[],
  start: Date,
  end: Date,
): number | null {
  if (samples.length === 0) return null;
  if (end.getTime() <= start.getTime()) return 0;
  // Sort defensively — caller should already pass them sorted.
  const sorted = [...samples].sort((a, b) => a.time.getTime() - b.time.getTime());

  const v0 = valueAt(sorted, start);
  const v1 = valueAt(sorted, end);
  if (v0 === null || v1 === null) return null;
  const diff = v1 - v0;
  // Defensive: ignore meter resets (negative deltas) — return null so
  // the worker can mark the attribution as estimated.
  return diff < 0 ? null : Math.round(diff * 100) / 100;
}

function valueAt(sorted: readonly TotaliserSample[], at: Date): number | null {
  const t = at.getTime();
  // Bracket [lo, hi].
  let lo: TotaliserSample | null = null;
  let hi: TotaliserSample | null = null;
  for (const s of sorted) {
    const st = s.time.getTime();
    if (st <= t) lo = s;
    if (st >= t && hi === null) hi = s;
  }
  if (lo && hi && lo !== hi) {
    const span = hi.time.getTime() - lo.time.getTime();
    if (span === 0) return lo.value;
    const frac = (t - lo.time.getTime()) / span;
    return lo.value + (hi.value - lo.value) * frac;
  }
  if (lo) return lo.value;     // window extends past last sample — clamp
  if (hi) return hi.value;     // window starts before first sample — clamp
  return null;
}
