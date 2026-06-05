import { Module } from "@nestjs/common";
import { SpectroController } from "./spectro.controller.js";
import { SpectroService } from "./spectro.service.js";
import { SpectroRepository } from "./spectro.repository.js";
import { HeatsModule } from "../heats/heats.module.js";

// GradeSpecsModule + AlertsModule + AuditModule are all @Global, so we
// don't import them here.
@Module({
  imports: [HeatsModule],
  controllers: [SpectroController],
  providers: [SpectroService, SpectroRepository],
  exports: [SpectroService],
})
export class SpectroModule {}
