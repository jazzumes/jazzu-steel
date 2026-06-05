import "./guard.js";
import type { Grade } from "@jazzu/shared";

// IS 1786 mechanical thresholds. Numbers for Fe500D mirror the table in
// prod.md §7. Other grades are PLACEHOLDERS — QA-head sign-off needed
// before production seeding (same caveat as @jazzu/mocks/grade-specs).

export interface SeedGradeMechSpec {
  grade: Grade;
  yieldMinMpa: number | null;
  utsMinMpa: number | null;
  utsYsRatioMin: number | null;
  elongationMinPct: number | null;
  bendMandrel: string | null;
  rebendMandrel: string | null;
}

export const GRADE_MECH_SPECS_SEED: SeedGradeMechSpec[] = [
  { grade: "Fe500",  yieldMinMpa: 500, utsMinMpa: 545, utsYsRatioMin: 1.08, elongationMinPct: 12, bendMandrel: "3d", rebendMandrel: "5d" },
  { grade: "Fe500D", yieldMinMpa: 500, utsMinMpa: 565, utsYsRatioMin: 1.08, elongationMinPct: 16, bendMandrel: "3d", rebendMandrel: "5d" },
  { grade: "Fe550",  yieldMinMpa: 550, utsMinMpa: 585, utsYsRatioMin: 1.06, elongationMinPct: 10, bendMandrel: "4d", rebendMandrel: "6d" },
  { grade: "Fe550D", yieldMinMpa: 550, utsMinMpa: 600, utsYsRatioMin: 1.08, elongationMinPct: 14, bendMandrel: "4d", rebendMandrel: "6d" },
];
