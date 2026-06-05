import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { createBundleSchema, linkBarsToBundleSchema } from "@jazzu/shared";
import { BundlesService } from "./bundles.service.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Roles } from "../../auth/roles.decorator.js";

@Controller("bundles")
export class BundlesController {
  constructor(private readonly bundles: BundlesService) {}

  @Post()
  @HttpCode(201)
  @Roles("operator")
  create(@Body(new ZodValidationPipe(createBundleSchema)) body: unknown) {
    return this.bundles.create(body as Parameters<BundlesService["create"]>[0]);
  }

  @Get(":bundleNo")
  get(@Param("bundleNo") bundleNo: string) {
    return this.bundles.getOrFail(bundleNo);
  }

  @Post(":bundleNo/link-bars")
  @Roles("operator")
  linkBars(
    @Param("bundleNo") bundleNo: string,
    @Body(new ZodValidationPipe(linkBarsToBundleSchema)) body: unknown,
  ) {
    return this.bundles.linkBars(bundleNo, body as Parameters<BundlesService["linkBars"]>[1]);
  }

  @Get(":bundleNo/genealogy")
  genealogy(@Param("bundleNo") bundleNo: string) {
    return this.bundles.genealogy(bundleNo);
  }
}
