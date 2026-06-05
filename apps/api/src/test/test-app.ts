import "reflect-metadata";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AppModule } from "../app.module.js";
import { JazzuDomainExceptionFilter } from "../errors/domain-exception.filter.js";
import { RolesGuard } from "../auth/roles.guard.js";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Boots a real Postgres+Timescale via testcontainers, applies the Prisma
// schema (`db push`) + the timescale.sql DDL, then starts the Nest app.
// Used by every integration test in M1.

export interface TestApp {
  app: INestApplication;
  url: string;
  container: StartedPostgreSqlContainer;
  cleanup: () => Promise<void>;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../../../../");
const SCHEMA_PATH = path.join(REPO_ROOT, "packages/db/prisma/schema.prisma");
const TIMESCALE_SQL = path.join(REPO_ROOT, "packages/db/sql/timescale.sql");

export async function startTestApp(): Promise<TestApp> {
  const container = await new PostgreSqlContainer("timescale/timescaledb:2.17.2-pg16")
    .withUsername("jazzu")
    .withPassword("jazzu")
    .withDatabase("jazzu")
    .start();

  const dbUrl = container.getConnectionUri();
  process.env.DATABASE_URL = dbUrl;
  // M5: tests run in dev+service modes. Service keys for the edge cases.
  process.env.AUTH_MODE = "dev,service";
  process.env.SERVICE_KEYS = "svc:edge-srk:test-edge-key,svc:mtc-gen:test-mtc-key,svc:energy-attrib:test-attrib-key";

  execSync(
    `pnpm --filter @jazzu/db exec prisma db push --schema="${SCHEMA_PATH}" --skip-generate --accept-data-loss`,
    { env: { ...process.env, DATABASE_URL: dbUrl }, stdio: "inherit" },
  );
  execSync(`psql "${dbUrl}" -v ON_ERROR_STOP=1 -f "${TIMESCALE_SQL}"`, { stdio: "inherit" });

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix("api/v1");
  app.useGlobalFilters(new JazzuDomainExceptionFilter());
  app.useGlobalGuards(new RolesGuard(app.get(Reflector)));
  await app.init();
  await app.listen(0);
  const baseUrl = await app.getUrl();
  return {
    app,
    url: `${baseUrl}/api/v1`,
    container,
    cleanup: async () => {
      await app.close();
      await container.stop();
    },
  };
}
