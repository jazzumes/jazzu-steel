import { Module } from "@nestjs/common";
import { BiomassController } from "./biomass.controller.js";
import { BiomassService } from "./biomass.service.js";

@Module({
  controllers: [BiomassController],
  providers: [BiomassService],
  exports: [BiomassService],
})
export class BiomassModule {}
