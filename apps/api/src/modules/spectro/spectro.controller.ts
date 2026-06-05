import { Body, Controller, Get, HttpCode, Param, Post, Query } from "@nestjs/common";
import { spectroIngestSchema } from "@jazzu/shared";
import { SpectroService } from "./spectro.service.js";
import { ZodValidationPipe } from "../../common/zod-validation.pipe.js";
import { Roles } from "../../auth/roles.decorator.js";

@Controller()
export class SpectroController {
  constructor(private readonly spectro: SpectroService) {}

  // POST /api/v1/spectro/ingest — called by the edge OES Bridge Agent.
  // Heat-association rules per spec.md §4.1: if heat_no is null we
  // queue the reading as "unassigned". Auto-time-association is forbidden.
  @Post("spectro/ingest")
  @HttpCode(202)
  @Roles("service", "lab_chemist")
  ingest(@Body(new ZodValidationPipe(spectroIngestSchema)) body: unknown) {
    return this.spectro.ingest(body as Parameters<SpectroService["ingest"]>[0]);
  }

  // Heat detail chemistry tab (web).
  @Get("heats/:heatNo/chemistry")
  byHeat(@Param("heatNo") heatNo: string) {
    return this.spectro.byHeat(heatNo);
  }

  // Chemistry tracker page (web) — last N readings for a plant.
  @Get("spectro/tracker")
  tracker(@Query("plant") plant = "SRK", @Query("take") take = "100") {
    return this.spectro.tracker(plant, Number(take));
  }
}
