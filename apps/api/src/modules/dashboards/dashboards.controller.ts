import { Controller, Get, Query } from "@nestjs/common";
import { DashboardsService } from "./dashboards.service.js";
import { Roles } from "../../auth/roles.decorator.js";

@Controller("dashboards")
export class DashboardsController {
  constructor(private readonly dash: DashboardsService) {}

  @Get("shift")
  shift(@Query("plant") plant = "SRK", @Query("date") date?: string) {
    const isoDate = date ?? new Date().toISOString().slice(0, 10);
    return this.dash.shiftSummary(plant, isoDate);
  }

  // Group roll-up — promoter / admin only.
  @Get("group")
  @Roles("promoter", "plant_head")
  group(@Query("plants") plants?: string) {
    const list = (plants ?? "SRK,PDY").split(",").map((s) => s.trim()).filter(Boolean);
    return this.dash.groupRollup(list);
  }

  @Get("meter-trend")
  meterTrend(
    @Query("meter") meterId: string,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    return this.dash.meterTrend(meterId, from, to);
  }
}
