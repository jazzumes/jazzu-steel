import { Module } from "@nestjs/common";
import { HeatsController } from "./heats.controller.js";
import { HeatsService } from "./heats.service.js";
import { HeatsRepository } from "./heats.repository.js";

@Module({
  controllers: [HeatsController],
  providers: [HeatsService, HeatsRepository],
  exports: [HeatsService, HeatsRepository],
})
export class HeatsModule {}
