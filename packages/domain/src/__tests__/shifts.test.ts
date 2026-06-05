import { describe, it, expect } from "vitest";
import { shiftCodeForUtc } from "../shifts.js";

describe("shiftCodeForUtc", () => {
  it("buckets 14:32 IST into shift B", () => {
    // 14:32 IST = 09:02 UTC
    expect(shiftCodeForUtc(new Date("2026-04-22T09:02:00Z"))).toBe("B");
  });

  it("buckets 06:00 IST into shift A boundary", () => {
    // 06:00 IST = 00:30 UTC
    expect(shiftCodeForUtc(new Date("2026-04-22T00:30:00Z"))).toBe("A");
  });

  it("buckets 23:00 IST into shift C", () => {
    // 23:00 IST = 17:30 UTC
    expect(shiftCodeForUtc(new Date("2026-04-22T17:30:00Z"))).toBe("C");
  });

  it("buckets 02:00 IST (next day) into shift C", () => {
    // 02:00 IST = 20:30 UTC previous day
    expect(shiftCodeForUtc(new Date("2026-04-22T20:30:00Z"))).toBe("C");
  });
});
