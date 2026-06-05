import { Module } from "@nestjs/common";
import { AuditQueryController } from "./audit-query.controller.js";
import { AuditQueryService } from "./audit-query.service.js";

@Module({
  controllers: [AuditQueryController],
  providers: [AuditQueryService],
})
export class AuditQueryModule {}
