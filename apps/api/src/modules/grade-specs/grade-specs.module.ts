import { Global, Module } from "@nestjs/common";
import { GradeSpecsRepository } from "./grade-specs.repository.js";
import { GradeSpecsService } from "./grade-specs.service.js";

@Global()
@Module({
  providers: [GradeSpecsRepository, GradeSpecsService],
  exports: [GradeSpecsService],
})
export class GradeSpecsModule {}
