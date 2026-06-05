// R1 implication: entity numbers (heat / billet / bar / bundle / mtc) are
// human-meaningful, server-generated. Daily-per-plant serial.
//   Heat / billet / bar:  3-digit serial (HT-SRK-20260422-007)
//   Bundle:               4-digit serial (BN-SRK-20260422-0412)
// (prod.md §5)

import {
  ENTITY_PREFIX,
  HEAT_NO_REGEX,
  BILLET_NO_REGEX,
  BAR_NO_REGEX,
  BUNDLE_NO_REGEX,
  type PlantCode,
} from "@jazzu/shared";

export interface ParsedEntityNo {
  plantCode: PlantCode;
  date: string; // YYYY-MM-DD (IST date used during generation)
  serial: number;
}

function parseWith(regex: RegExp, label: string, no: string): ParsedEntityNo {
  const match = regex.exec(no);
  if (!match) {
    throw new Error(`invalid ${label} number "${no}"`);
  }
  const [, plantCode, ymd, serialStr] = match;
  const date = `${ymd!.slice(0, 4)}-${ymd!.slice(4, 6)}-${ymd!.slice(6, 8)}`;
  return {
    plantCode: plantCode as PlantCode,
    date,
    serial: Number.parseInt(serialStr!, 10),
  };
}

export const parseHeatNo   = (no: string) => parseWith(HEAT_NO_REGEX,   "heat",   no);
export const parseBilletNo = (no: string) => parseWith(BILLET_NO_REGEX, "billet", no);
export const parseBarNo    = (no: string) => parseWith(BAR_NO_REGEX,    "bar",    no);
export const parseBundleNo = (no: string) => parseWith(BUNDLE_NO_REGEX, "bundle", no);

function ymdFromIstDate(istDate: Date): string {
  // Caller guarantees the date is the IST wall-clock date.
  const y = istDate.getUTCFullYear();
  const m = String(istDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(istDate.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

function format(prefix: string, plant: PlantCode, istDate: Date, serial: number, pad: number): string {
  return `${prefix}-${plant}-${ymdFromIstDate(istDate)}-${String(serial).padStart(pad, "0")}`;
}

export const formatHeatNo   = (p: PlantCode, d: Date, n: number) => format(ENTITY_PREFIX.HEAT,       p, d, n, 3);
export const formatBilletNo = (p: PlantCode, d: Date, n: number) => format(ENTITY_PREFIX.BILLET,     p, d, n, 3);
export const formatBarNo    = (p: PlantCode, d: Date, n: number) => format(ENTITY_PREFIX.ROLLED_BAR, p, d, n, 3);
export const formatBundleNo = (p: PlantCode, d: Date, n: number) => format(ENTITY_PREFIX.BUNDLE,     p, d, n, 4);

// IST wall-clock date from a UTC instant. Used by the serial allocator
// so a heat tapped at 23:30 IST gets the IST-day serial, not the UTC-day.
export function istDateForUtc(utc: Date): Date {
  const offsetMin = 5 * 60 + 30;
  return new Date(utc.getTime() + offsetMin * 60_000);
}
