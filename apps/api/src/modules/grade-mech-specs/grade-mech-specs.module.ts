import { Global, Module } from "@nestjs/common";
import { GradeMechSpecsService } from "./grade-mech-specs.service.js";

@Global()
@Module({
  providers: [GradeMechSpecsService],
  exports: [GradeMechSpecsService],
})
export class GradeMechSpecsModule {}
