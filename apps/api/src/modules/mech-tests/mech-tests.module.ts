import { Module } from "@nestjs/common";
import { MechTestsController } from "./mech-tests.controller.js";
import { MechTestsService } from "./mech-tests.service.js";
import { MechTestsRepository } from "./mech-tests.repository.js";
import { BundlesModule } from "../bundles/bundles.module.js";

@Module({
  imports: [BundlesModule],
  controllers: [MechTestsController],
  providers: [MechTestsService, MechTestsRepository],
  exports: [MechTestsService],
})
export class MechTestsModule {}
