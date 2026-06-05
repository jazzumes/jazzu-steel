import { Worker, Queue } from "bullmq";
import IORedis from "ioredis";
import { Prisma, getPrisma } from "@jazzu/db";
import { consumptionInWindow, kwhPerTonne } from "@jazzu/domain";

// energy-attrib worker. Two paths:
//   1. Recurring "tick" job (every 60s) scans recently-tapped heats and
//      re-computes their attribution. Idempotent: upsert.
//   2. On-demand job for a single heat (used by integration tests).
// Both call attributeHeat() which is the single source of R5 logic in
// the worker process.

const FURNACE_METER: Record<string, string> = {
  "IF-01": "if01_kwh",
  "IF-02": "if02_kwh",
};

export async function attributeHeat(heatNo: string): Promise<{ heatNo: string; written: boolean; furnaceKwh?: number; kwhPerTonne?: number }> {
  const prisma = getPrisma();
  const heat = await prisma.heat.findUnique({ where: { heatNo } });
  if (!heat || !heat.tapAt || !heat.tapWeightKg) return { heatNo, written: false };
  const meterId = FURNACE_METER[heat.furnaceId];
  if (!meterId) return { heatNo, written: false };

  const raw = await prisma.energySample.findMany({
    where: { meterId, time: { gte: heat.heatStartAt, lte: heat.tapAt } },
    orderBy: { time: "asc" },
  });
  const series = raw.map((r) => ({ time: r.time, value: Number(r.value) }));
  const kwh = consumptionInWindow(series, heat.heatStartAt, heat.tapAt);
  if (kwh === null) return { heatNo, written: false };

  const kwhPerT = kwhPerTonne({ furnaceKwh: kwh, tapWeightKg: heat.tapWeightKg });

  await prisma.heatEnergyAttribution.upsert({
    where: { heatNo },
    update: {
      furnaceKwh: new Prisma.Decimal(kwh),
      kwhPerTonne: new Prisma.Decimal(kwhPerT),
      computedAt: new Date(),
    },
    create: {
      heatNo,
      furnaceKwh: new Prisma.Decimal(kwh),
      kwhPerTonne: new Prisma.Decimal(kwhPerT),
    },
  });
  await prisma.auditLog.create({
    data: {
      actorEmpId: "svc:energy-attrib", actorRole: "service",
      entityType: "heat", entityId: heatNo, action: "update",
      diff: { after: { attribution: { furnaceKwh: kwh, kwhPerTonne: kwhPerT } } },
    },
  });
  return { heatNo, written: true, furnaceKwh: kwh, kwhPerTonne: kwhPerT };
}

async function attributeRecent(takeMinutes?: number): Promise<number> {
  const prisma = getPrisma();
  // Default 4 hours; override with ENERGY_ATTRIB_WINDOW_MIN=<n> for dev where
  // the seeded canonical heats have fixed old timestamps.
  const windowMin = takeMinutes ?? Number(process.env.ENERGY_ATTRIB_WINDOW_MIN ?? 240);
  const since = new Date(Date.now() - windowMin * 60_000);
  const heats = await prisma.heat.findMany({
    where: { status: "tapped", tapAt: { gte: since } },
    orderBy: { tapAt: "desc" }, take: 500,
  });
  let written = 0;
  for (const h of heats) {
    const r = await attributeHeat(h.heatNo);
    if (r.written) written++;
  }
  return written;
}

export function startEnergyWorker() {
  const redis = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
    maxRetriesPerRequest: null,
  });

  // Recurring schedule using BullMQ repeatable job.
  const queue = new Queue("energy-attrib", { connection: redis });
  queue.add(
    "tick",
    {},
    { repeat: { every: 60_000 }, removeOnComplete: 50, removeOnFail: 100 },
  ).catch((e) => console.error("energy-attrib repeat add failed:", e));

  const worker = new Worker(
    "energy-attrib",
    async (job) => {
      if (job.name === "tick") {
        const n = await attributeRecent();
        return { written: n };
      }
      if (job.name === "attribute-heat") {
        return attributeHeat((job.data as { heatNo: string }).heatNo);
      }
      return { skipped: true };
    },
    { connection: redis, concurrency: 1 },
  );
  worker.on("completed", (job, ret) => {
    if (job.name === "tick" && (ret as any)?.written > 0) {
      console.log(`energy-attrib tick: wrote ${(ret as any).written} attributions`);
    }
  });
  worker.on("failed", (job, err) => console.error(`energy-attrib ${job?.name} failed: ${err?.message}`));

  process.on("SIGTERM", async () => {
    await worker.close();
    await queue.close();
  });
  return worker;
}
