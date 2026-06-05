import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { submitMechTestSchema } from "@jazzu/shared";
import { MechTestsService } from "./mech-tests.service.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Roles } from "../../auth/roles.decorator.js";

@Controller()
export class MechTestsController {
  constructor(private readonly tests: MechTestsService) {}

  @Post("mech-tests")
  @HttpCode(201)
  @Roles("qc_tech", "qa_head")
  submit(@Body(new ZodValidationPipe(submitMechTestSchema)) body: unknown) {
    return this.tests.submit(body as Parameters<MechTestsService["submit"]>[0]);
  }

  @Get("bundles/:bundleNo/mech-tests")
  list(@Param("bundleNo") bundleNo: string) {
    return this.tests.listByBundle(bundleNo);
  }
}
