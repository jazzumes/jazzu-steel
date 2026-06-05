// MTC numbers: MTC-{plant}-{year}-{serial}
// Year-scoped serial (vs daily for heats/billets) — large customers
// expect a continuous yearly sequence on certificates. (prod.md §7
// example: MTC-SRK-2026-04871)

import { ENTITY_PREFIX, type PlantCode } from "@jazzu/shared";

export function formatMtcNo(plant: PlantCode, year: number, serial: number): string {
  return `${ENTITY_PREFIX.MTC}-${plant}-${year}-${String(serial).padStart(5, "0")}`;
}
