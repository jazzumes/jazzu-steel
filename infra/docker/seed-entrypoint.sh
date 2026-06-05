#!/bin/sh
set -eu

echo "─── Jazzu seed container ───"

# Prisma's DATABASE_URL carries a ?schema=public query param that psql
# doesn't understand. Strip it for the raw-SQL step.
PSQL_URL="${DATABASE_URL%%\?*}"

# 1) Prisma schema push (uses db push, not migrate — no migration history yet).
cd /repo
pnpm --filter @jazzu/db exec prisma db push --schema=prisma/schema.prisma --skip-generate --accept-data-loss

# 2) Promote energy_samples → Timescale hypertable and create the
#    v_bundle_genealogy view. Idempotent.
psql "$PSQL_URL" -v ON_ERROR_STOP=1 -f /repo/packages/db/sql/timescale.sql

# 3) Canonical mock data.
pnpm exec tsx /repo/scripts/seed.ts

echo "─── seed complete ───"
