import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { createBarSchema } from "@jazzu/shared";
import { BarsService } from "./bars.service.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Roles } from "../../auth/roles.decorator.js";

@Controller("bars")
export class BarsController {
  constructor(private readonly bars: BarsService) {}

  @Post()
  @HttpCode(201)
  @Roles("operator")
  create(@Body(new ZodValidationPipe(createBarSchema)) body: unknown) {
    return this.bars.create(body as Parameters<BarsService["create"]>[0]);
  }

  @Get(":barNo")
  get(@Param("barNo") barNo: string) {
    return this.bars.getOrFail(barNo);
  }
}
