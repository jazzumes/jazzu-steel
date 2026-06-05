# @jazzu/db

Prisma schema + generated client for the Jazzu Steel cloud. Owns the
single source of truth for the relational schema described in `spec.md §3`.

## Layout

```
prisma/
  schema.prisma   # Prisma models — heats, billets, bars, bundles, spectro,
                  # mech_tests, mtcs, energy_samples (declared so the
                  # client is typed), heat_energy_attribution, biomass_log,
                  # grade_specs, audit_log
sql/
  timescale.sql   # Raw SQL: turn energy_samples into a hypertable + create
                  # the v_bundle_genealogy view. Apply after prisma migrate.
src/
  index.ts        # `getPrisma()` — lazy singleton client for app code
```

## Workflow

```bash
pnpm db:generate           # generate the typed client (.generated/client)
pnpm db:migrate            # apply Prisma migrations to the local DB
psql $DATABASE_URL -f packages/db/sql/timescale.sql  # M0 manual step
pnpm seed                  # load grade_specs + canonical mock heats
```

The Timescale step is intentionally separate — Prisma can't express
hypertables, but it _can_ describe `energy_samples` as a regular table
which is then promoted in-place. The promotion is idempotent.

## Conventions enforced here
- Heat / billet / bar / bundle numbers are human-meaningful strings (PKs).
- All weights are integers in kilograms.
- All timestamps are `TIMESTAMPTZ` in UTC.
- `spectro_elements.status` and `spectro_readings.verdict` are nullable so
  ingest can land them before the server-side R4 evaluator runs.
