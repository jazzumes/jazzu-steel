import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { currentActor } from "../actor/actor.context.js";

// R6 — every mutation to heats / mtcs / mech_tests / spectro_readings
// writes an audit row: actor, timestamp, diff. Background workers must
// be running inside `runWithActor({ empId: "svc:<name>" })`.

export type AuditEntityType =
  | "heat"
  | "billet"
  | "rolled_bar"
  | "bundle"
  | "mtc"
  | "mech_test"
  | "spectro_reading";

export type AuditAction = "create" | "update" | "delete" | "sign";

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(args: {
    entityType: AuditEntityType;
    entityId: string;
    action: AuditAction;
    before?: unknown;
    after?: unknown;
  }): Promise<void> {
    const actor = currentActor();
    await this.prisma.auditLog.create({
      data: {
        actorEmpId: actor.empId,
        actorRole: actor.role ?? null,
        entityType: args.entityType,
        entityId: args.entityId,
        action: args.action,
        diff: args.before !== undefined || args.after !== undefined
          ? { before: args.before ?? null, after: args.after ?? null }
          : undefined,
      },
    });
  }
}
