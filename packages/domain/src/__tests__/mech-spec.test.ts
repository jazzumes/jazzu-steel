import { describe, it, expect } from "vitest";
import { evaluateMech } from "../mech-spec.js";

const FE500D_SPEC = {
  yieldMinMpa: 500,
  utsMinMpa: 565,
  utsYsRatioMin: 1.08,
  elongationMinPct: 16,
  bendMandrel: "3d",
  rebendMandrel: "5d",
};

describe("evaluateMech (R3 supporting helper)", () => {
  it("matches the prod.md §7 reference bundle (BN-…-0412): pass", () => {
    const r = evaluateMech(
      {
        yieldMpa: 527, utsMpa: 614, utsYsRatio: 1.165, elongationPct: 18.4,
        bendResult: "pass", bendMandrel: "3d", rebendResult: "pass", rebendMandrel: "5d",
      },
      FE500D_SPEC,
    );
    expect(r.verdict).toBe("pass");
    expect(r.failures).toEqual([]);
  });

  it("derives uts_ys_ratio when not supplied", () => {
    const r = evaluateMech(
      {
        yieldMpa: 527, utsMpa: 614, elongationPct: 18.4,
        bendResult: "pass", bendMandrel: "3d", rebendResult: "pass", rebendMandrel: "5d",
        utsYsRatio: null,
      },
      FE500D_SPEC,
    );
    expect(r.derivedUtsYsRatio).toBeCloseTo(1.165, 3);
    expect(r.verdict).toBe("pass");
  });

  it("low yield + low elongation → fail with both reasons", () => {
    const r = evaluateMech(
      {
        yieldMpa: 480, utsMpa: 540, utsYsRatio: 1.125, elongationPct: 14,
        bendResult: "pass", bendMandrel: "3d", rebendResult: "pass", rebendMandrel: "5d",
      },
      FE500D_SPEC,
    );
    expect(r.verdict).toBe("fail");
    expect(r.failures).toContain("yield_below_min");
    expect(r.failures).toContain("uts_below_min");
    expect(r.failures).toContain("elongation_below_min");
  });

  it("bend cracked → fail", () => {
    const r = evaluateMech(
      {
        yieldMpa: 527, utsMpa: 614, utsYsRatio: 1.165, elongationPct: 18.4,
        bendResult: "fail", bendMandrel: "3d", rebendResult: "pass", rebendMandrel: "5d",
      },
      FE500D_SPEC,
    );
    expect(r.verdict).toBe("fail");
    expect(r.failures).toContain("bend_failed");
  });
});
