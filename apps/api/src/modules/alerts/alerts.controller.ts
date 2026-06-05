import { Controller, Get, Query } from "@nestjs/common";
import { AlertsService } from "./alerts.service.js";

@Controller("alerts")
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  list(
    @Query("plant") plant?: string,
    @Query("entity") entityId?: string,
    @Query("take") take?: string,
  ) {
    return this.alerts.list({
      plantCode: plant,
      entityId,
      take: take ? Number(take) : undefined,
    });
  }
}
