import { Body, Controller, Get, HttpCode, Post, Query } from "@nestjs/common";
import { biomassLogSchema } from "@jazzu/shared";
import { BiomassService } from "./biomass.service.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Roles } from "../../auth/roles.decorator.js";

@Controller("biomass-log")
export class BiomassController {
  constructor(private readonly biomass: BiomassService) {}

  @Post()
  @HttpCode(201)
  @Roles("operator", "dispatch")    // weighbridge clerk or operator
  record(@Body(new ZodValidationPipe(biomassLogSchema)) body: unknown) {
    return this.biomass.record(body as Parameters<BiomassService["record"]>[0]);
  }

  @Get()
  list(@Query("plant") plant?: string, @Query("from") from?: string, @Query("to") to?: string) {
    return this.biomass.list({
      plantCode: plant,
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });
  }
}
