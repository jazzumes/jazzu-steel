import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, UsePipes } from "@nestjs/common";
import { addHeatChargeSchema, createHeatSchema, tapHeatSchema } from "@jazzu/shared";
import { HeatsService } from "./heats.service.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Roles } from "../../auth/roles.decorator.js";

@Controller("heats")
export class HeatsController {
  constructor(private readonly heats: HeatsService) {}

  @Post()
  @HttpCode(201)
  @Roles("operator")
  @UsePipes(new ZodValidationPipe(createHeatSchema))
  create(@Body() body: unknown) {
    return this.heats.create(body as Parameters<HeatsService["create"]>[0]);
  }

  @Get()
  list(
    @Query("plant") plant?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("take") take?: string,
    @Query("skip") skip?: string,
  ) {
    return this.heats.list({
      plantCode: plant,
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
      take: take ? Number(take) : undefined,
      skip: skip ? Number(skip) : undefined,
    });
  }

  @Get(":heatNo")
  get(@Param("heatNo") heatNo: string) {
    return this.heats.getOrFail(heatNo);
  }

  @Patch(":heatNo/charge")
  @Roles("operator")
  addCharge(
    @Param("heatNo") heatNo: string,
    @Body(new ZodValidationPipe(addHeatChargeSchema)) body: unknown,
  ) {
    return this.heats.addCharge(heatNo, body as Parameters<HeatsService["addCharge"]>[1]);
  }

  @Patch(":heatNo/tap")
  @Roles("operator")
  tap(
    @Param("heatNo") heatNo: string,
    @Body(new ZodValidationPipe(tapHeatSchema)) body: unknown,
  ) {
    return this.heats.tap(heatNo, body as Parameters<HeatsService["tap"]>[1]);
  }
}
