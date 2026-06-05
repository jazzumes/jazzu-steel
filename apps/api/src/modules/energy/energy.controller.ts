import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import { energyIngestSchema } from "@jazzu/shared";
import { EnergyService } from "./energy.service.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Roles } from "../../auth/roles.decorator.js";

@Controller("energy")
export class EnergyController {
  constructor(private readonly energy: EnergyService) {}

  // POST /api/v1/energy/samples — bulk; called by the edge modbus_poller.
  @Post("samples")
  @HttpCode(202)
  @Roles("service")
  ingest(@Body(new ZodValidationPipe(energyIngestSchema)) body: unknown) {
    return this.energy.ingest(body as Parameters<EnergyService["ingest"]>[0]);
  }

  // Read-side for the heat detail page.
  @Get("heat/:heatNo")
  forHeat(@Param("heatNo") heatNo: string) {
    return this.energy.forHeat(heatNo);
  }
}
