import { Body, Controller, Get, HttpCode, Param, Post, Query } from "@nestjs/common";
import { createBilletSchema } from "@jazzu/shared";
import { BilletsService } from "./billets.service.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Roles } from "../../auth/roles.decorator.js";

@Controller("billets")
export class BilletsController {
  constructor(private readonly billets: BilletsService) {}

  @Post()
  @HttpCode(201)
  @Roles("operator")
  create(@Body(new ZodValidationPipe(createBilletSchema)) body: unknown) {
    return this.billets.create(body as Parameters<BilletsService["create"]>[0]);
  }

  @Get(":billetNo")
  get(@Param("billetNo") billetNo: string) {
    return this.billets.getOrFail(billetNo);
  }

  @Get()
  listByHeat(@Query("heat") heatNo: string) {
    return this.billets.listByHeat(heatNo);
  }
}
