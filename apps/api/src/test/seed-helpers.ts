// Seeds the minimum reference data integration tests need: plants,
// IS 1786 element ranges, and IS 1786 mechanical thresholds.

import { GRADE_SPECS_SEED, GRADE_MECH_SPECS_SEED } from "@jazzu/mocks";
import { Prisma, PrismaClient } from "@jazzu/db";

export async function seedPlantsAndSpecs(): Promise<void> {
  const prisma = new PrismaClient();
  await prisma.plant.upsert({
    where: { code: "SRK" },
    update: {}, create: { code: "SRK", name: "Srikalahasti", timezone: "Asia/Kolkata" },
  });
  for (const row of GRADE_SPECS_SEED) {
    await prisma.gradeSpec.upsert({
      where: { grade_element: { grade: row.grade, element: row.element } },
      update: {
        specMinPct: row.specMinPct ?? null,
        specMaxPct: row.specMaxPct ?? null,
        warnMarginPct: row.warnMarginPct ?? null,
      },
      create: {
        grade: row.grade,
        element: row.element,
        specMinPct: row.specMinPct ?? null,
        specMaxPct: row.specMaxPct ?? null,
        warnMarginPct: row.warnMarginPct ?? null,
        source: "IS 1786 (test seed)",
      },
    });
  }
  for (const r of GRADE_MECH_SPECS_SEED) {
    await prisma.gradeMechSpec.upsert({
      where: { grade: r.grade },
      update: {
        yieldMinMpa: r.yieldMinMpa !== null ? new Prisma.Decimal(r.yieldMinMpa) : null,
        utsMinMpa: r.utsMinMpa !== null ? new Prisma.Decimal(r.utsMinMpa) : null,
        utsYsRatioMin: r.utsYsRatioMin !== null ? new Prisma.Decimal(r.utsYsRatioMin) : null,
        elongationMinPct: r.elongationMinPct !== null ? new Prisma.Decimal(r.elongationMinPct) : null,
        bendMandrel: r.bendMandrel,
        rebendMandrel: r.rebendMandrel,
      },
      create: {
        grade: r.grade,
        yieldMinMpa: r.yieldMinMpa !== null ? new Prisma.Decimal(r.yieldMinMpa) : null,
        utsMinMpa: r.utsMinMpa !== null ? new Prisma.Decimal(r.utsMinMpa) : null,
        utsYsRatioMin: r.utsYsRatioMin !== null ? new Prisma.Decimal(r.utsYsRatioMin) : null,
        elongationMinPct: r.elongationMinPct !== null ? new Prisma.Decimal(r.elongationMinPct) : null,
        bendMandrel: r.bendMandrel,
        rebendMandrel: r.rebendMandrel,
        source: "IS 1786 (test seed)",
      },
    });
  }
  await prisma.$disconnect();
}
