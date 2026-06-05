-- Apply AFTER `prisma migrate dev`. Idempotent.
-- Turns energy_samples into a Timescale hypertable and adds the
-- v_bundle_genealogy convenience view used by M1 lookups (spec.md §3.2).

-- 1) Hypertable for time-series energy data.
SELECT create_hypertable(
  'energy_samples',
  'time',
  if_not_exists => TRUE,
  migrate_data  => TRUE
);

-- 2) Genealogy view: bundle → bar → billet → heat
CREATE OR REPLACE VIEW v_bundle_genealogy AS
SELECT
    bn.bundle_no,
    bn.grade,
    bn.diameter_mm,
    bn.bundle_weight_kg,
    br.bar_no,
    br.rolled_at,
    bl.billet_no,
    bl.cast_at,
    h.heat_no,
    h.furnace_id,
    h.operator_emp_id,
    h.tap_at,
    h.grade_target
FROM bundles bn
JOIN bundle_bars bb  ON bb.bundle_no = bn.bundle_no
JOIN rolled_bars br  ON br.bar_no    = bb.bar_no
JOIN billets bl      ON bl.billet_no = br.billet_no
JOIN heats h         ON h.heat_no    = bl.heat_no;
