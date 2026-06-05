import { Module } from "@nestjs/common";
import IORedis from "ioredis";
import { Queue } from "bullmq";
import { MtcsController } from "./mtcs.controller.js";
import { MtcsService } from "./mtcs.service.js";
import { MtcsRepository } from "./mtcs.repository.js";
import { MTC_GENERATOR, type MtcGenerator } from "./mtc-generator.js";
import { InlineMtcGenerator } from "./inline-mtc-generator.js";
import { BundlesModule } from "../bundles/bundles.module.js";
import { MechTestsModule } from "../mech-tests/mech-tests.module.js";
import { SpectroModule } from "../spectro/spectro.module.js";

// Generator selection:
//   MTC_GENERATOR_MODE=inline (default in dev/test)  → render in-process
//   MTC_GENERATOR_MODE=queue  (prod / staging)        → push BullMQ job
class BullMqMtcGenerator implements MtcGenerator {
  private readonly queue: Queue;
  constructor() {
    const redis = new IORedis(process.env.REDIS_URL || "redis://localhost:6379", {
      maxRetriesPerRequest: null,
    });
    this.queue = new Queue("mtc-gen", { connection: redis });
  }
  async enqueue(mtcNo: string): Promise<void> {
    await this.queue.add("generate", { mtcNo }, { removeOnComplete: 100, removeOnFail: 500 });
  }
}

@Module({
  imports: [BundlesModule, MechTestsModule, SpectroModule],
  controllers: [MtcsController],
  providers: [
    MtcsService,
    MtcsRepository,
    InlineMtcGenerator,
    {
      provide: MTC_GENERATOR,
      useFactory: (inline: InlineMtcGenerator) => {
        const mode = process.env.MTC_GENERATOR_MODE || "inline";
        return mode === "queue" ? new BullMqMtcGenerator() : inline;
      },
      inject: [InlineMtcGenerator],
    },
  ],
  exports: [MtcsService],
})
export class MtcsModule {}
