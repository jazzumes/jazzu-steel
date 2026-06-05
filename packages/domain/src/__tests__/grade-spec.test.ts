import { describe, it, expect } from "vitest";
import { evaluateElement, rollupVerdict } from "../grade-spec.js";

const sulphurFe500D = {
  element: "S",
  specMinPct: 0,
  specMaxPct: 0.045,
  warnMarginPct: 0.005,
};

describe("evaluateElement (R4)", () => {
  it("returns ok for value comfortably inside range", () => {
    expect(evaluateElement(0.030, sulphurFe500D)).toBe("ok");
  });

  it("returns warn near the upper bound", () => {
    // prod.md §6 example: S = 0.042% on heat 007 → warn (within 0.005 of 0.045)
    expect(evaluateElement(0.042, sulphurFe500D)).toBe("warn");
  });

  it("returns fail above the upper bound", () => {
    // prompt.md §7 mock heat 009: S = 0.047 → fail
    expect(evaluateElement(0.047, sulphurFe500D)).toBe("fail");
  });
});

describe("rollupVerdict", () => {
  it("any fail → out_of_spec", () => {
    expect(rollupVerdict(["ok", "ok", "fail"])).toBe("out_of_spec");
  });
  it("any warn (no fail) → warn", () => {
    expect(rollupVerdict(["ok", "warn", "ok"])).toBe("warn");
  });
  it("all ok → ok", () => {
    expect(rollupVerdict(["ok", "ok", "ok"])).toBe("ok");
  });
});
