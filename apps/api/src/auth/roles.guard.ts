import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { tryCurrentActor } from "../actor/actor.context.js";
import { ROLES_META, PUBLIC_META } from "./roles.decorator.js";
import type { Role } from "./roles.js";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_META, [
      ctx.getHandler(), ctx.getClass(),
    ]);
    if (isPublic) return true;

    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_META, [
      ctx.getHandler(), ctx.getClass(),
    ]);
    // No @Roles() on the handler → allow (e.g. GET list that reads are fine for anyone authenticated).
    if (!required || required.length === 0) return true;

    const actor = tryCurrentActor();
    if (!actor) throw new ForbiddenException("no actor in context");

    if (actor.roles.includes("admin")) return true;                // admin implicitly
    if (required.some((r) => actor.roles.includes(r))) return true;

    throw new ForbiddenException(
      `role required: ${required.join(" | ")}; actor roles: [${actor.roles.join(", ")}]`,
    );
  }
}
