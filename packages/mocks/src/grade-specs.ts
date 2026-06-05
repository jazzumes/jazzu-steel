import "./guard.js";
import type { Grade } from "@jazzu/shared";

// IS 1786 element ranges used at Pulkit. These mirror the values shown in
// the prod.md reference chemistry block (heat HT-SRK-20260422-007). They
// are PLACEHOLDERS for v1 development — the QA head must confirm before
// production seeding. (Open question listed in docs/milestones/M0.md.)
export interface SeedGradeSpec {
  grade: Grade;
  element: string;
  specMinPct: number | null;
  specMaxPct: number | null;
  warnMarginPct: number | null;
}

const FE500D_BASE: Omit<SeedGradeSpec, "grade">[] = [
  { element: "C",  specMinPct: 0.20, specMaxPct: 0.25,  warnMarginPct: 0.01  },
  { element: "Mn", specMinPct: 0.60, specMaxPct: 1.50,  warnMarginPct: 0.05  },
  { element: "Si", specMinPct: 0.10, specMaxPct: 0.35,  warnMarginPct: 0.03  },
  { element: "S",  specMinPct: 0.00, specMaxPct: 0.045, warnMarginPct: 0.005 },
  { element: "P",  specMinPct: 0.00, specMaxPct: 0.045, warnMarginPct: 0.005 },
  { element: "Cu", specMinPct: 0.00, specMaxPct: 0.40,  warnMarginPct: 0.05  },
  { element: "Cr", specMinPct: 0.00, specMaxPct: 0.30,  warnMarginPct: 0.03  },
  { element: "Ni", specMinPct: 0.00, specMaxPct: 0.30,  warnMarginPct: 0.03  },
];

// For M0 we seed all four grades from the same Fe500D template — refined
// per IS 1786 in M2 once the QA head signs off.
export const GRADE_SPECS_SEED: SeedGradeSpec[] = (
  ["Fe500", "Fe500D", "Fe550", "Fe550D"] as const
).flatMap((grade) => FE500D_BASE.map((row) => ({ grade, ...row })));
