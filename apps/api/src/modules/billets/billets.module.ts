import { Module } from "@nestjs/common";
import { BilletsController } from "./billets.controller.js";
import { BilletsService } from "./billets.service.js";
import { BilletsRepository } from "./billets.repository.js";
import { HeatsModule } from "../heats/heats.module.js";

@Module({
  imports: [HeatsModule],
  controllers: [BilletsController],
  providers: [BilletsService, BilletsRepository],
  exports: [BilletsService, BilletsRepository],
})
export class BilletsModule {}
