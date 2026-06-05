import { Injectable, Logger } from "@nestjs/common";
import { AlertsRepository } from "./alerts.repository.js";

// M2: persist alerts. SMS/WhatsApp delivery wires in M5 polish.

export interface RaiseAlertInput {
  plantCode: string;
  kind: "chemistry_out_of_spec" | "chemistry_warn";
  severity: "info" | "warn" | "crit";
  entityType: "heat" | "bundle" | "mtc";
  entityId: string;
  summary: string;
  payload?: Record<string, unknown>;
}

@Injectable()
export class AlertsService {
  private readonly log = new Logger("Alerts");
  constructor(private readonly repo: AlertsRepository) {}

  async raise(input: RaiseAlertInput) {
    const alert = await this.repo.create({
      plantCode: input.plantCode,
      kind: input.kind,
      severity: input.severity,
      entityType: input.entityType,
      entityId: input.entityId,
      summary: input.summary,
      payload: input.payload as never,
    });
    this.log.warn(`[${input.severity}] ${input.kind} on ${input.entityType} ${input.entityId} — ${input.summary}`);
    return alert;
  }

  list(args: { plantCode?: string; entityId?: string; take?: number }) {
    return this.repo.list(args);
  }
}
