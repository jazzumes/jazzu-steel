import { Controller, Get, Query } from "@nestjs/common";
import { AuditQueryService } from "./audit-query.service.js";
import { Roles } from "../../auth/roles.decorator.js";

@Controller("audit")
export class AuditQueryController {
  constructor(private readonly audit: AuditQueryService) {}

  @Get()
  @Roles("admin")
  list(
    @Query("entityType") entityType?: string,
    @Query("entity") entityId?: string,
    @Query("actor") actor?: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("take") take?: string,
  ) {
    return this.audit.list({
      entityType,
      entityId,
      actor,
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
      take: take ? Number(take) : undefined,
    });
  }
}
