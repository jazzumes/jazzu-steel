import { Module } from "@nestjs/common";
import { BarsController } from "./bars.controller.js";
import { BarsService } from "./bars.service.js";
import { BarsRepository } from "./bars.repository.js";
import { BilletsModule } from "../billets/billets.module.js";

@Module({
  imports: [BilletsModule],
  controllers: [BarsController],
  providers: [BarsService, BarsRepository],
  exports: [BarsService, BarsRepository],
})
export class BarsModule {}
