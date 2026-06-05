import { Injectable, Logger } from "@nestjs/common";
import { renderMtcPdf, signPdfStub } from "@jazzu/mtc-render";
import type { MtcGenerator } from "./mtc-generator.js";
import { MtcsRepository } from "./mtcs.repository.js";
import { BundlesService } from "../bundles/bundles.service.js";
import { MechTestsService } from "../mech-tests/mech-tests.service.js";
import { SpectroService } from "../spectro/spectro.service.js";
import { S3Service } from "../s3/s3.service.js";
import { AuditService } from "../../audit/audit.service.js";
import { runWithActor } from "../../actor/actor.context.js";
import { mtcRenderInputFor } from "./build-render-input.js";

// In-process MTC generation. Used by:
//   • dev (default), so MTCs Just Work without a separate worker
//   • integration tests, so end-to-end timing is measurable
// Production swaps in the BullMQ-backed implementation declared in
// MtcsModule (MTC_GENERATOR_MODE=queue).

@Injectable()
export class InlineMtcGenerator implements MtcGenerator {
  private readonly log = new Logger("InlineMtcGen");

  constructor(
    private readonly repo: MtcsRepository,
    private readonly bundles: BundlesService,
    private readonly tests: MechTestsService,
    private readonly spectro: SpectroService,
    private readonly s3: S3Service,
    private readonly audit: AuditService,
  ) {}

  async enqueue(mtcNo: string): Promise<void> {
    // Run as the worker service principal so the audit row is correctly
    // attributed regardless of the original request actor.
    await runWithActor({ empId: "svc:mtc-gen" }, async () => {
      try {
        await this.repo.update(mtcNo, { status: "rendering" });
        const renderInput = await mtcRenderInputFor(
          mtcNo, this.repo, this.bundles, this.tests, this.spectro,
        );
        const pdf = await renderMtcPdf(renderInput);
        const signed = await signPdfStub(pdf);
        const key = `mtc/${new Date().getUTCFullYear()}/${mtcNo}.pdf`;
        await this.s3.putObject(this.s3.mtcBucket, key, signed.bytes, "application/pdf");
        await this.repo.update(mtcNo, {
          status: "signed",
          pdfS3Key: key,
          signedAt: new Date(),
          failureReason: null,
        });
        await this.audit.record({
          entityType: "mtc", entityId: mtcNo, action: "sign",
          after: { pdfS3Key: key, signatureMethod: signed.signatureMethod },
        });
        this.log.log(`MTC ${mtcNo} signed → s3://${this.s3.mtcBucket}/${key}`);
      } catch (err) {
        const msg = (err as Error).message ?? String(err);
        this.log.error(`MTC ${mtcNo} failed: ${msg}`);
        await this.repo.update(mtcNo, { status: "failed", failureReason: msg.slice(0, 500) });
      }
    });
  }
}
