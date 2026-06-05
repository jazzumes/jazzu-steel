import { Inject, Injectable } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import type { GenerateMtcInput, PlantCode } from "@jazzu/shared";
import { parseBundleNo } from "@jazzu/domain";
import { MtcsRepository } from "./mtcs.repository.js";
import { MTC_GENERATOR, type MtcGenerator } from "./mtc-generator.js";
import { BundlesService } from "../bundles/bundles.service.js";
import { MechTestsService } from "../mech-tests/mech-tests.service.js";
import { SpectroService } from "../spectro/spectro.service.js";
import { NumberAllocator } from "../../common/number-allocator.service.js";
import { S3Service } from "../s3/s3.service.js";
import { AuditService } from "../../audit/audit.service.js";
import { JazzuDomainError, NotFoundDomainError } from "../../errors/domain-error.js";

@Injectable()
export class MtcsService {
  constructor(
    private readonly repo: MtcsRepository,
    private readonly bundles: BundlesService,
    private readonly tests: MechTestsService,
    private readonly spectro: SpectroService,
    private readonly numbers: NumberAllocator,
    private readonly s3: S3Service,
    private readonly audit: AuditService,
    @Inject(MTC_GENERATOR) private readonly generator: MtcGenerator,
  ) {}

  // R3 enforcement. Returns 422 with a specific reason on each failure.
  async generate(input: GenerateMtcInput) {
    const bundle = await this.bundles.getOrFail(input.bundleNo);
    if (bundle.status !== "tested" && bundle.status !== "dispatched") {
      throw new JazzuDomainError(
        "bundle_not_tested",
        `bundle ${input.bundleNo} is in status ${bundle.status} — must be tested before MTC`,
      );
    }
    const latest = await this.tests.latestForBundle(input.bundleNo);
    if (!latest) {
      throw new JazzuDomainError(
        "bundle_not_tested",
        `bundle ${input.bundleNo} has no mech tests on record`,
      );
    }
    if (latest.verdict !== "pass") {
      throw new JazzuDomainError(
        "mech_failed",
        `latest mech test for bundle ${input.bundleNo} has verdict ${latest.verdict}`,
      );
    }

    // Customer info — schema enforces required, but double-check for safety.
    if (!input.customerName || !input.customerPo || !input.challanNo) {
      throw new JazzuDomainError(
        "missing_customer_info",
        "customerName, customerPo, and challanNo are required",
      );
    }

    // Pick the heat that this bundle traces back to (R2 says ≥1 bar = ≥1 heat).
    const genealogy = await this.bundles.genealogy(input.bundleNo);
    const heatNo = genealogy.chain[0]?.heat.heatNo;
    if (!heatNo) {
      throw new JazzuDomainError(
        "bundle_not_tested",
        `bundle ${input.bundleNo} has no linked heats — cannot certify`,
      );
    }

    const chemistry = await this.spectro.byHeat(heatNo);
    if (chemistry.length === 0) {
      throw new JazzuDomainError(
        "chemistry_missing",
        `no chemistry on record for heat ${heatNo}`,
      );
    }
    const lastChem = chemistry[0]!; // chemistry is sorted desc by sampledAt
    if (lastChem.verdict === "out_of_spec") {
      throw new JazzuDomainError(
        "chemistry_out_of_spec",
        `latest chemistry for heat ${heatNo} is out of spec`,
        422,
        { readingId: lastChem.id },
      );
    }

    const { plantCode } = parseBundleNo(input.bundleNo);
    const now = new Date();
    const mtcNo = await this.numbers.allocateMtcNo(plantCode as PlantCode, now);
    const qrToken = randomBytes(24).toString("base64url");

    const created = await this.repo.create({
      mtcNo,
      bundleNo: input.bundleNo,
      heatNo,
      customerName: input.customerName,
      customerPo: input.customerPo,
      challanNo: input.challanNo,
      status: "queued",
      qrToken,
      signedByEmpId: input.signedByEmpId,
    });

    await this.audit.record({
      entityType: "mtc",
      entityId: mtcNo,
      action: "create",
      after: { bundleNo: created.bundleNo, heatNo, customer: input.customerName, status: created.status },
    });

    await this.generator.enqueue(mtcNo);

    return { mtcNo: created.mtcNo, status: created.status, qrToken: created.qrToken };
  }

  async getOrFail(mtcNo: string) {
    const m = await this.repo.findByNo(mtcNo);
    if (!m) throw new NotFoundDomainError("mtc_not_found", `mtc ${mtcNo} not found`);
    return m;
  }

  list(args: { plant?: string; status?: string; take?: number }) {
    const plantPrefix = args.plant ? `MTC-${args.plant}-` : undefined;
    return this.repo.list({ plantPrefix, status: args.status, take: args.take });
  }

  async signedPdfUrl(mtcNo: string): Promise<string> {
    const m = await this.getOrFail(mtcNo);
    if (!m.pdfS3Key || m.status !== "signed") {
      throw new JazzuDomainError(
        "mtc_pdf_not_ready",
        `MTC ${mtcNo} is in status ${m.status} — PDF not ready`,
      );
    }
    return this.s3.signedGetUrl(this.s3.mtcBucket, m.pdfS3Key);
  }
}
