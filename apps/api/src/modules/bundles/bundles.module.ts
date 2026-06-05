import { Module } from "@nestjs/common";
import { BundlesController } from "./bundles.controller.js";
import { BundlesService } from "./bundles.service.js";
import { BundlesRepository } from "./bundles.repository.js";
import { BarsModule } from "../bars/bars.module.js";
import { HeatsModule } from "../heats/heats.module.js";

@Module({
  imports: [BarsModule, HeatsModule],
  controllers: [BundlesController],
  providers: [BundlesService, BundlesRepository],
  exports: [BundlesService, BundlesRepository],
})
export class BundlesModule {}
