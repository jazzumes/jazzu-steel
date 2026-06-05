import { Controller, Get, Param } from "@nestjs/common";
import { MtcsRepository } from "../mtcs/mtcs.repository.js";
import { BundlesService } from "../bundles/bundles.service.js";
import { NotFoundDomainError } from "../../errors/domain-error.js";
import { Public } from "../../auth/roles.decorator.js";

// Public, no-auth verification endpoint. Returns a small whitelisted
// summary — no PII, no internal IDs, no audit info. Backed by the
// random qrToken stored on the MTC row.

@Controller("verify")
@Public()
export class VerifyController {
  constructor(
    private readonly repo: MtcsRepository,
    private readonly bundles: BundlesService,
  ) {}

  @Get(":qrToken")
  async verify(@Param("qrToken") qrToken: string) {
    const mtc = await this.repo.findByQrToken(qrToken);
    if (!mtc) throw new NotFoundDomainError("mtc_not_found", "no MTC with this token");
    if (mtc.status !== "signed") {
      return { verified: false, reason: `mtc_status:${mtc.status}` };
    }
    const bundle = await this.bundles.getOrFail(mtc.bundleNo);
    return {
      verified: true,
      mtcNo: mtc.mtcNo,
      issuedAt: mtc.signedAt ?? mtc.createdAt,
      bundleNo: mtc.bundleNo,
      heatNo: mtc.heatNo,
      grade: bundle.grade,
      diameterMm: bundle.diameterMm ? Number(bundle.diameterMm) : null,
      bundleWeightKg: bundle.bundleWeightKg ?? null,
      customerName: mtc.customerName,
    };
  }
}
