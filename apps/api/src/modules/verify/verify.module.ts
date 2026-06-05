import { Module } from "@nestjs/common";
import { VerifyController } from "./verify.controller.js";
import { MtcsModule } from "../mtcs/mtcs.module.js";
import { BundlesModule } from "../bundles/bundles.module.js";
import { MtcsRepository } from "../mtcs/mtcs.repository.js";

@Module({
  imports: [MtcsModule, BundlesModule],
  controllers: [VerifyController],
  providers: [MtcsRepository],
})
export class VerifyModule {}
