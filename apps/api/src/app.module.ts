import { Module, MiddlewareConsumer, NestModule } from "@nestjs/common";
import { Controller, Get } from "@nestjs/common";
import { PrismaModule } from "./prisma/prisma.module.js";
import { AuditModule } from "./audit/audit.module.js";
import { CommonModule } from "./common/common.module.js";
import { HeatsModule } from "./modules/heats/heats.module.js";
import { BilletsModule } from "./modules/billets/billets.module.js";
import { BarsModule } from "./modules/bars/bars.module.js";
import { BundlesModule } from "./modules/bundles/bundles.module.js";
import { GradeSpecsModule } from "./modules/grade-specs/grade-specs.module.js";
import { GradeMechSpecsModule } from "./modules/grade-mech-specs/grade-mech-specs.module.js";
import { AlertsModule } from "./modules/alerts/alerts.module.js";
import { SpectroModule } from "./modules/spectro/spectro.module.js";
import { MechTestsModule } from "./modules/mech-tests/mech-tests.module.js";
import { S3Module } from "./modules/s3/s3.module.js";
import { MtcsModule } from "./modules/mtcs/mtcs.module.js";
import { VerifyModule } from "./modules/verify/verify.module.js";
import { EnergyModule } from "./modules/energy/energy.module.js";
import { BiomassModule } from "./modules/biomass/biomass.module.js";
import { DashboardsModule } from "./modules/dashboards/dashboards.module.js";
import { AuditQueryModule } from "./modules/audit/audit-query.module.js";
import { ActorMiddleware } from "./actor/actor.middleware.js";

@Controller()
class HealthController {
  @Get("/healthz")
  health() {
    return { status: "ok", milestone: "M5" };
  }
}

@Module({
  imports: [
    PrismaModule,
    AuditModule,
    CommonModule,
    GradeSpecsModule,
    GradeMechSpecsModule,
    AlertsModule,
    S3Module,
    HeatsModule,
    BilletsModule,
    BarsModule,
    BundlesModule,
    SpectroModule,
    MechTestsModule,
    MtcsModule,
    VerifyModule,
    EnergyModule,
    BiomassModule,
    DashboardsModule,
    AuditQueryModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(ActorMiddleware).forRoutes("*");
  }
}
