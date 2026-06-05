import { Injectable, Logger, NestMiddleware, UnauthorizedException } from "@nestjs/common";
import type { Request, Response, NextFunction } from "express";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { runWithActor, type Actor } from "./actor.context.js";
import { loadAuthConfig, type AuthConfig } from "../auth/auth.config.js";
import { isHumanRole, SERVICE_ROLE } from "../auth/roles.js";

// Resolves the actor and wraps the rest of the request pipeline in
// AsyncLocalStorage so audit + role checks can read it without prop
// drilling. Three modes: oidc (JWT), service (X-Service-Key), dev
// (x-actor-emp-id) — see auth.config.ts.

// Routes excluded from auth: public MTC verify portal + healthz.
const PUBLIC_PREFIXES = [
  "/api/v1/verify/",
  "/api/v1/healthz",
  "/healthz",
];

@Injectable()
export class ActorMiddleware implements NestMiddleware {
  private readonly log = new Logger("Auth");
  private readonly config: AuthConfig;
  private readonly jwks: ReturnType<typeof createRemoteJWKSet> | null;

  constructor() {
    this.config = loadAuthConfig();
    this.jwks = this.config.oidc
      ? createRemoteJWKSet(new URL(this.config.oidc.jwksUri))
      : null;
  }

  async use(req: Request, _res: Response, next: NextFunction) {
    // Public route? run with an anon actor so downstream still has one in ALS.
    if (isPublic(req.originalUrl ?? req.url)) {
      return runWithActor({ empId: "anon", roles: [] }, () => next());
    }

    const actor = await this.resolveActor(req);
    if (!actor) {
      return next(new UnauthorizedException("missing or invalid credentials"));
    }
    runWithActor(actor, () => next());
  }

  private async resolveActor(req: Request): Promise<Actor | null> {
    // 1) Bearer JWT → OIDC
    if (this.config.modes.has("oidc") && this.jwks && this.config.oidc) {
      const auth = req.header("authorization") || "";
      if (auth.startsWith("Bearer ")) {
        const token = auth.slice(7).trim();
        try {
          const { payload } = await jwtVerify(token, this.jwks, {
            issuer: this.config.oidc.issuer,
            audience: this.config.oidc.audience,
          });
          return jwtToActor(payload, this.config.oidc.empIdClaim, this.config.oidc.rolesClaim);
        } catch (err) {
          this.log.warn(`jwt verify failed: ${(err as Error).message}`);
          // Fall through to other modes — maybe the client also sent a service key.
        }
      }
    }

    // 2) Service key → workers + edge agent
    if (this.config.modes.has("service")) {
      const key = req.header("x-service-key");
      if (key) {
        const rec = this.config.serviceKeys.get(key);
        if (!rec) {
          this.log.warn("unknown service key presented");
          return null;
        }
        return { empId: rec.empId, role: SERVICE_ROLE, roles: [SERVICE_ROLE] };
      }
    }

    // 3) Dev header (local only; config guards against NODE_ENV=production).
    if (this.config.modes.has("dev")) {
      const empId = (req.header("x-actor-emp-id") || "").trim();
      if (empId) {
        const rolesHeader = (req.header("x-actor-role") || "admin").trim();
        const roles = rolesHeader.split(",").map((r) => r.trim()).filter(Boolean);
        return { empId, role: roles[0], roles };
      }
      // Anonymous GET is allowed in dev mode for convenience — role checks
      // still run downstream, so anon can only hit routes that don't
      // require a role.
      if (req.method === "GET") {
        return { empId: "anon", roles: [] };
      }
    }

    return null;
  }
}

function isPublic(url: string): boolean {
  return PUBLIC_PREFIXES.some((p) => url.startsWith(p));
}

function jwtToActor(payload: JWTPayload, empIdClaim: string, rolesClaim: string): Actor {
  const empId = typeof payload[empIdClaim] === "string"
    ? (payload[empIdClaim] as string)
    : (payload.sub ?? "unknown");
  const raw = payload[rolesClaim];
  const roles: string[] = Array.isArray(raw)
    ? raw.filter((r): r is string => typeof r === "string" && isHumanRole(r))
    : [];
  return { empId, role: roles[0], roles };
}
