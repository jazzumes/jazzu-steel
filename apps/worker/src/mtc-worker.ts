import { Worker } from "bullmq";
import IORedis from "ioredis";
import { Prisma, getPrisma } from "@jazzu/db";
import { renderMtcPdf, signPdfStub, shutdownRenderer } from "@jazzu/mtc-render";
import { DISPLAY_TZ, PLANT_NAMES, type PlantCode } from "@jazzu/shared";
import { parseBundleNo } from "@jazzu/domain";
import { makeS3 } from "./s3-client.js";

// BullMQ consumer for the "mtc-gen" queue. Mirrors the inline generator
// in apps/api but runs in its own container in production. Both paths
// converge on @jazzu/mtc-render → S3 → DB update.

const fmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: DISPLAY_TZ,
  year: "numeric", month: "short", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hour12: false,
});
const ist = (d: Date | null | undefined) => d ? `${fmt.format(d)} IST` : "—";

async function buildAndSign(mtcNo: string): Promise<void> {
  const prisma = getPrisma();
  const s3 = makeS3();
  const mtc = await prisma.mtc.findUniqueOrThrow({ where: { mtcNo } });
  await prisma.mtc.update({ where: { mtcNo }, data: { status: "rendering" } });

  const bundle = await prisma.bundle.findUniqueOrThrow({ where: { bundleNo: mtc.bundleNo } });
  const mech = await prisma.mechTest.findFirst({
    where: { bundleNo: mtc.bundleNo }, orderBy: { testedAt: "desc" },
  });
  if (!mech) throw new Error(`no mech test for bundle ${mtc.bundleNo}`);

  const reading = await prisma.spectroReading.findFirst({
    where: { heatNo: mtc.heatNo }, orderBy: { sampledAt: "desc" },
    include: { elements: { orderBy: { element: "asc" } } },
  });
  if (!reading) throw new Error(`no chemistry for heat ${mtc.heatNo}`);

  const { plantCode } = parseBundleNo(mtc.bundleNo);
  const verifyUrl = `${process.env.MTC_VERIFY_BASE_URL || "http://localhost:3000/verify"}/${mtc.qrToken}`;
  const decToNum = (d: Prisma.Decimal | null | undefined) => d ? Number(d) : "—";

  const pdf = await renderMtcPdf({
    mtcNo: mtc.mtcNo,
    issuedAt: ist(mtc.createdAt),
    producer: { name: "Pulkit Metals Pvt. Ltd.", bisLicense: "BIS-XXXXX" },
    plant: { code: plantCode, name: PLANT_NAMES[plantCode as PlantCode] ?? plantCode },
    customer: { name: mtc.customerName ?? "—", po: mtc.customerPo ?? "—", challan: mtc.challanNo ?? "—" },
    bundle: {
      no: bundle.bundleNo, grade: bundle.grade,
      diameterMm: decToNum(bundle.diameterMm),
      lengthM: decToNum(bundle.lengthM),
      weightKg: bundle.bundleWeightKg ?? "—",
    },
    heat: { no: mtc.heatNo },
    chemistry: {
      sampleNo: reading.sampleNo,
      sampledAt: ist(reading.sampledAt),
      elements: reading.elements.map((e) => ({
        element: e.element,
        value: e.valuePct ? Number(e.valuePct).toFixed(3) : "—",
      })),
    },
    mech: {
      yieldMpa: decToNum(mech.yieldMpa),
      utsMpa: decToNum(mech.utsMpa),
      utsYsRatio: mech.utsYsRatio ? Number(mech.utsYsRatio).toFixed(3) : "—",
      elongationPct: decToNum(mech.elongationPct),
      bendResult: mech.bendResult ?? "—", bendMandrel: mech.bendMandrel ?? "—",
      rebendResult: mech.rebendResult ?? "—", rebendMandrel: mech.rebendMandrel ?? "—",
      massPerMKg: decToNum(mech.massPerMKg),
      massVariationPct: decToNum(mech.massVariationPct),
    },
    signatory: { empId: mtc.signedByEmpId ?? "—", signedAt: ist(mtc.signedAt ?? new Date()) },
    verifyUrl,
  });

  const signed = await signPdfStub(pdf);
  const key = `mtc/${new Date().getUTCFullYear()}/${mtc.mtcNo}.pdf`;
  await s3.putPdf(key, signed.bytes);

  await prisma.mtc.update({
    where: { mtcNo }, data: {
      status: "signed", pdfS3Key: key, signedAt: new Date(), failureReason: null,
    },
  });
  await prisma.auditLog.create({
    data: {
      actorEmpId: "svc:mtc-gen", actorRole: "service",
      entityType: "mtc", entityId: mtcNo, action: "sign",
      diff: { after: { pdfS3Key: key, signatureMethod: signed.signatureMethod } },
    },
  });
}

export function startMtcWorker() {
  const redis = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
    maxRetriesPerRequest: null,
  });
  const worker = new Worker(
    "mtc-gen",
    async (job) => {
      const { mtcNo } = job.data as { mtcNo: string };
      try {
        await buildAndSign(mtcNo);
      } catch (err) {
        const msg = (err as Error).message ?? String(err);
        const prisma = getPrisma();
        await prisma.mtc.update({
          where: { mtcNo }, data: { status: "failed", failureReason: msg.slice(0, 500) },
        });
        throw err;
      }
    },
    { connection: redis, concurrency: 2 },
  );
  worker.on("completed", (job) => console.log(`MTC ${job.data.mtcNo} signed`));
  worker.on("failed",    (job, err) => console.error(`MTC ${job?.data?.mtcNo} failed: ${err?.message}`));

  process.on("SIGTERM", async () => {
    await worker.close();
    await shutdownRenderer();
  });
  return worker;
}
