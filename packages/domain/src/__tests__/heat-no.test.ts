import { describe, it, expect } from "vitest";
import {
  parseHeatNo,
  parseBilletNo,
  parseBundleNo,
  formatHeatNo,
  formatBilletNo,
  formatBundleNo,
  istDateForUtc,
} from "../heat-no.js";

describe("parseHeatNo", () => {
  it("parses the canonical Pulkit demo heat", () => {
    expect(parseHeatNo("HT-SRK-20260422-007")).toEqual({
      plantCode: "SRK",
      date: "2026-04-22",
      serial: 7,
    });
  });

  it("rejects malformed numbers", () => {
    expect(() => parseHeatNo("HT-SRK-2026-04-22-007")).toThrow();
    expect(() => parseHeatNo("BL-SRK-20260422-007")).toThrow();
  });
});

describe("formatHeatNo", () => {
  it("zero-pads the serial to 3 digits", () => {
    const d = new Date(Date.UTC(2026, 3, 22)); // 22-Apr-2026
    expect(formatHeatNo("SRK", d, 7)).toBe("HT-SRK-20260422-007");
  });
});

describe("billet / bundle formatters", () => {
  const d = new Date(Date.UTC(2026, 3, 22));
  it("billet pads to 3 digits", () => {
    expect(formatBilletNo("SRK", d, 31)).toBe("BL-SRK-20260422-031");
    expect(parseBilletNo("BL-SRK-20260422-031").serial).toBe(31);
  });
  it("bundle pads to 4 digits", () => {
    expect(formatBundleNo("SRK", d, 412)).toBe("BN-SRK-20260422-0412");
    expect(parseBundleNo("BN-SRK-20260422-0412").serial).toBe(412);
  });
});

describe("istDateForUtc", () => {
  it("23:30 IST on 22-Apr is 18:00 UTC on 22-Apr", () => {
    // tap at 18:00:00 UTC → IST is 23:30 same day
    expect(istDateForUtc(new Date("2026-04-22T18:00:00Z")).getUTCDate()).toBe(22);
  });
  it("00:30 IST on 23-Apr is 19:00 UTC on 22-Apr — IST date should be 23rd", () => {
    expect(istDateForUtc(new Date("2026-04-22T19:00:00Z")).getUTCDate()).toBe(23);
  });
});
