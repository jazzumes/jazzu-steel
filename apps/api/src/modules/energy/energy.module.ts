import { Module } from "@nestjs/common";
import { EnergyController } from "./energy.controller.js";
import { EnergyService } from "./energy.service.js";
import { EnergyRepository } from "./energy.repository.js";
import { HeatsModule } from "../heats/heats.module.js";

@Module({
  imports: [HeatsModule],
  controllers: [EnergyController],
  providers: [EnergyService, EnergyRepository],
  exports: [EnergyService],
})
export class EnergyModule {}
