// Plant codes — SRK + PDY are deployed in v1; LAG is stubbed (prod.md §5).
export const PLANT_CODES = ["SRK", "PDY", "LAG"] as const;
export type PlantCode = (typeof PLANT_CODES)[number];

export const DEPLOYED_PLANT_CODES = ["SRK", "PDY"] as const satisfies readonly PlantCode[];

export const PLANT_NAMES: Record<PlantCode, string> = {
  SRK: "Srikalahasti",
  PDY: "Puducherry",
  LAG: "Lagos",
};

// Shifts (R7) — IST. Stored on heats as A | B | C.
export const SHIFT_CODES = ["A", "B", "C"] as const;
export type ShiftCode = (typeof SHIFT_CODES)[number];

export const SHIFT_BOUNDARIES_IST: Record<ShiftCode, { startHour: number; endHour: number }> = {
  A: { startHour: 6,  endHour: 14 },  // 06:00 – 14:00 IST
  B: { startHour: 14, endHour: 22 },  // 14:00 – 22:00 IST
  C: { startHour: 22, endHour: 30 },  // 22:00 – 06:00 IST (wrap)
};

// Grades — IS 1786 (prompt.md §2 glossary).
export const GRADES = ["Fe500", "Fe500D", "Fe550", "Fe550D"] as const;
export type Grade = (typeof GRADES)[number];

// Entity-number prefixes (prod.md §5).
export const ENTITY_PREFIX = {
  HEAT: "HT",
  BILLET: "BL",
  ROLLED_BAR: "BR",
  BUNDLE: "BN",
  MTC: "MTC",
} as const;

// Heat-no regex: HT-{plant}-{YYYYMMDD}-{serial}
// Serial is 3+ digits (heats) or 4+ digits (bundles); we match loosely here
// and let the domain package validate semantics.
export const HEAT_NO_REGEX  = /^HT-([A-Z]{3})-(\d{8})-(\d{3,})$/;
export const BILLET_NO_REGEX = /^BL-([A-Z]{3})-(\d{8})-(\d{3,})$/;
export const BAR_NO_REGEX    = /^BR-([A-Z]{3})-(\d{8})-(\d{3,})$/;
export const BUNDLE_NO_REGEX = /^BN-([A-Z]{3})-(\d{8})-(\d{4,})$/;

// Display timezone (R7).
export const DISPLAY_TZ = "Asia/Kolkata";
