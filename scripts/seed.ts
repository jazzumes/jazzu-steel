// Idempotent seed for local dev. Loads:
//   1. Plants (SRK, PDY, LAG-stub)
//   2. Grade specs (IS 1786 placeholders — confirm with QA head)
//   3. The three canonical mock heats from prompt.md §7, with charges,
//      billets, a sample bundle, and the bundle_bars link for HT-007.
//
// Re-running is safe: every insert uses upsert / skipDuplicates.
//
// Run: `pnpm seed`. Requires DATABASE_URL set (see .env.example).

import { Prisma, getPrisma } from "@jazzu/db";
import {
  CANONICAL_HEATS,
  GRADE_SPECS_SEED,
  GRADE_MECH_SPECS_SEED,
  type MockHeat,
} from "@jazzu/mocks";
import { DEPLOYED_PLANT_CODES, PLANT_NAMES, DISPLAY_TZ } from "@jazzu/shared";

async function seedPlants(prisma: ReturnType<typeof getPrisma>) {
  const plants = [...DEPLOYED_PLANT_CODES, "LAG"] as const;
  for (const code of plants) {
    await prisma.plant.upsert({
      where: { code },
      update: { name: PLANT_NAMES[code], timezone: DISPLAY_TZ, active: code !== "LAG" },
      create: { code, name: PLANT_NAMES[code], timezone: DISPLAY_TZ, active: code !== "LAG" },
    });
  }
  console.log(`  ✓ plants seeded (${plants.join(", ")})`);
}

async function seedGradeSpecs(prisma: ReturnType<typeof getPrisma>) {
  for (const row of GRADE_SPECS_SEED) {
    await prisma.gradeSpec.upsert({
      where: { grade_element: { grade: row.grade, element: row.element } },
      update: {
        specMinPct: row.specMinPct ?? null,
        specMaxPct: row.specMaxPct ?? null,
        warnMarginPct: row.warnMarginPct ?? null,
        source: "IS 1786 (placeholder)",
      },
      create: {
        grade: row.grade,
        element: row.element,
        specMinPct: row.specMinPct ?? null,
        specMaxPct: row.specMaxPct ?? null,
        warnMarginPct: row.warnMarginPct ?? null,
        source: "IS 1786 (placeholder)",
      },
    });
  }
  console.log(`  ✓ grade specs seeded (${GRADE_SPECS_SEED.length} rows)`);
}

async function seedMechSpecs(prisma: ReturnType<typeof getPrisma>) {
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
        source: "IS 1786 (placeholder)",
      },
    });
  }
  console.log(`  ✓ mech specs seeded (${GRADE_MECH_SPECS_SEED.length} grades)`);
}

async function seedHeat(prisma: ReturnType<typeof getPrisma>, h: MockHeat) {
  await prisma.heat.upsert({
    where: { heatNo: h.heatNo },
    update: {},
    create: {
      heatNo: h.heatNo,
      plantCode: h.plantCode,
      furnaceId: h.furnaceId,
      shiftCode: h.shiftCode,
      operatorEmpId: h.operatorEmpId,
      gradeTarget: h.gradeTarget,
      heatStartAt: new Date(h.heatStartAtUtc),
      tapAt: h.tapAtUtc ? new Date(h.tapAtUtc) : null,
      tapWeightKg: h.tapWeightKg,
      tapTempC: h.tapTempC !== null ? new Prisma.Decimal(h.tapTempC) : null,
      tapToTapMin: h.tapToTapMin,
      energyKwh: h.energyKwh !== null ? new Prisma.Decimal(h.energyKwh) : null,
      status: h.status,
    },
  });

  for (const c of h.charges) {
    // No natural unique key on heat_charges → use deterministic find-or-create.
    const existing = await prisma.heatCharge.findFirst({
      where: { heatNo: h.heatNo, materialType: c.materialType, weightKg: c.weightKg },
    });
    if (!existing) {
      await prisma.heatCharge.create({
        data: {
          heatNo: h.heatNo,
          materialType: c.materialType,
          weightKg: c.weightKg,
          addedAt: new Date(h.heatStartAtUtc),
        },
      });
    }
  }

  for (const b of h.billets) {
    await prisma.billet.upsert({
      where: { billetNo: b.billetNo },
      update: {},
      create: {
        billetNo: b.billetNo,
        heatNo: h.heatNo,
        crossSectionMm: b.crossSectionMm,
        lengthMm: b.lengthMm,
        weightKg: b.weightKg,
        castAt: h.tapAtUtc ? new Date(h.tapAtUtc) : null,
        status: "cast",
      },
    });
  }

  for (const bn of h.bundles) {
    // Roll one bar per source billet, then bundle them. Keeps M0 simple
    // while exercising the full chain.
    const barNos: string[] = [];
    for (const billetNo of bn.fromBilletNos) {
      const barNo = billetNo.replace("BL-", "BR-");
      await prisma.rolledBar.upsert({
        where: { barNo },
        update: {},
        create: {
          barNo,
          billetNo,
          diameterMm: new Prisma.Decimal(bn.diameterMm),
          grade: bn.grade,
          lengthM: new Prisma.Decimal(bn.lengthM),
          weightKg: bn.bundleWeightKg,
          rolledAt: h.tapAtUtc ? new Date(h.tapAtUtc) : null,
          millLine: "M1",
        },
      });
      barNos.push(barNo);
    }

    await prisma.bundle.upsert({
      where: { bundleNo: bn.bundleNo },
      update: {},
      create: {
        bundleNo: bn.bundleNo,
        grade: bn.grade,
        diameterMm: new Prisma.Decimal(bn.diameterMm),
        lengthM: new Prisma.Decimal(bn.lengthM),
        bundleWeightKg: bn.bundleWeightKg,
        bundleCount: bn.bundleCount,
        bundledAt: h.tapAtUtc ? new Date(h.tapAtUtc) : null,
        status: "bundled",
      },
    });

    for (const barNo of barNos) {
      await prisma.bundleBar.upsert({
        where: { bundleNo_barNo: { bundleNo: bn.bundleNo, barNo } },
        update: {},
        create: { bundleNo: bn.bundleNo, barNo },
      });
    }
  }

  console.log(`  ✓ heat ${h.heatNo} (${h.status}, ${h.billets.length} billets, ${h.bundles.length} bundles)`);
}

// The canonical mock heats hard-code serials (007 / 009 / 023, billets 031+,
// bundle 0412). Bump the number_counters table so live allocations after
// seed don't collide. Idempotent — uses GREATEST().
async function bumpCounters(prisma: ReturnType<typeof getPrisma>) {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS number_counters (
      plant_code TEXT NOT NULL,
      ist_date   DATE NOT NULL,
      kind       TEXT NOT NULL,
      next_serial INT  NOT NULL DEFAULT 1,
      PRIMARY KEY (plant_code, ist_date, kind)
    );
  `);
  const seeds: Array<[string, string, string, number]> = [
    ["SRK", "2026-04-22", "heat",   10],
    ["SRK", "2026-04-22", "billet", 60],
    ["SRK", "2026-04-22", "bar",   100],
    ["SRK", "2026-04-22", "bundle", 500],
    ["SRK", "2026-04-21", "heat",   30],
    ["SRK", "2026-04-21", "billet", 110],
  ];
  for (const [plant, date, kind, nextSerial] of seeds) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO number_counters (plant_code, ist_date, kind, next_serial)
       VALUES ($1, $2::date, $3, $4)
       ON CONFLICT (plant_code, ist_date, kind)
       DO UPDATE SET next_serial = GREATEST(number_counters.next_serial, EXCLUDED.next_serial)`,
      plant, date, kind, nextSerial,
    );
  }
  console.log("  ✓ number_counters bumped past canonical seeds");
}

async function main() {
  const prisma = getPrisma();
  console.log("Seeding Jazzu Steel local DB:");
  await seedPlants(prisma);
  await seedGradeSpecs(prisma);
  await seedMechSpecs(prisma);
  for (const h of CANONICAL_HEATS) {
    await seedHeat(prisma, h);
  }
  await bumpCounters(prisma);
  console.log("Done.");
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
