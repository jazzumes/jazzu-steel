import { describe, it, expect } from "vitest";
import { kwhPerTonne } from "../energy.js";

describe("kwhPerTonne (R5)", () => {
  it("matches the prod.md §5 reference heat", () => {
    // HT-SRK-20260422-007: 6,742 kWh / 9.82 MT ≈ 686.56 kWh/MT
    expect(kwhPerTonne({ furnaceKwh: 6742, tapWeightKg: 9820 })).toBeCloseTo(686.56, 2);
  });

  it("rejects zero / negative tap weight", () => {
    expect(() => kwhPerTonne({ furnaceKwh: 1000, tapWeightKg: 0 })).toThrow();
    expect(() => kwhPerTonne({ furnaceKwh: 1000, tapWeightKg: -1 })).toThrow();
  });
});
