import { describe, it, expect } from "vitest";
import { consumptionInWindow } from "../energy-window.js";

const samples = [
  { time: new Date("2026-04-22T08:00:00Z"), value: 100_000 },
  { time: new Date("2026-04-22T08:30:00Z"), value: 103_500 },
  { time: new Date("2026-04-22T09:00:00Z"), value: 106_742 },
];

describe("consumptionInWindow (R5 helper)", () => {
  it("recovers furnace_kwh between heat_start_at and tap_at", () => {
    const r = consumptionInWindow(samples, new Date("2026-04-22T08:00:00Z"), new Date("2026-04-22T09:00:00Z"));
    expect(r).toBe(6742);
  });

  it("interpolates between samples", () => {
    // Halfway between 100000 and 103500 → ~101750
    const r = consumptionInWindow(samples, new Date("2026-04-22T08:00:00Z"), new Date("2026-04-22T08:15:00Z"));
    expect(r).toBeCloseTo(1750, 0);
  });

  it("returns null on a meter reset (negative delta)", () => {
    const reset = [
      { time: new Date("2026-04-22T08:00:00Z"), value: 100_000 },
      { time: new Date("2026-04-22T09:00:00Z"), value: 50 },
    ];
    expect(consumptionInWindow(reset, new Date("2026-04-22T08:00:00Z"), new Date("2026-04-22T09:00:00Z"))).toBeNull();
  });

  it("returns null when no samples cover the window", () => {
    expect(consumptionInWindow([], new Date(), new Date())).toBeNull();
  });
});
