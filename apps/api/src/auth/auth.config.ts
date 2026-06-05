// Three auth modes:
//   • oidc    — JWT via JWKS (prod / staging). Discovery URL drives JWKS endpoint.
//   • service — X-Service-Key header (workers + edge agent). Static keys, env-loaded.
//   • dev     — accepts x-actor-emp-id header for local development.
//
// `oidc` and `service` can be enabled simultaneously (both will be tried
// per request). `dev` is mutually exclusive with `oidc` — never enabled
// in prod (we explicitly fail boot if NODE_ENV=production && AUTH_MODE=dev).

export type AuthMode = "oidc" | "service" | "dev";

export interface AuthConfig {
  modes: ReadonlySet<AuthMode>;
  oidc?: {
    issuer: string;
    audience: string;
    jwksUri: string;
    rolesClaim: string;        // e.g. "https://jazzu.steel/roles"
    empIdClaim: string;        // e.g. "https://jazzu.steel/emp_id"
  };
  serviceKeys: ReadonlyMap<string, { empId: string }>;
}

function parseModes(s: string | undefined): Set<AuthMode> {
  const raw = (s ?? "dev,service").split(",").map((x) => x.trim()).filter(Boolean);
  const out = new Set<AuthMode>();
  for (const m of raw) {
    if (m === "oidc" || m === "service" || m === "dev") out.add(m);
    else throw new Error(`unknown AUTH_MODE: ${m}`);
  }
  if (out.size === 0) throw new Error("AUTH_MODE must include at least one of oidc|service|dev");
  if (out.has("dev") && process.env.NODE_ENV === "production") {
    throw new Error("AUTH_MODE=dev refused in production");
  }
  return out;
}

// Service keys formatted: "svc:edge-srk:<key>,svc:mtc-gen:<key>,…"
function parseServiceKeys(s: string | undefined): Map<string, { empId: string }> {
  const map = new Map<string, { empId: string }>();
  if (!s) return map;
  for (const entry of s.split(",")) {
    const parts = entry.trim().split(":");
    if (parts.length < 3) continue;
    const empId = parts.slice(0, -1).join(":");        // re-join "svc:edge-srk"
    const key = parts[parts.length - 1]!;
    map.set(key, { empId });
  }
  return map;
}

export function loadAuthConfig(): AuthConfig {
  const modes = parseModes(process.env.AUTH_MODE);
  const oidc = modes.has("oidc")
    ? {
        issuer: required("OIDC_ISSUER"),
        audience: required("OIDC_AUDIENCE"),
        jwksUri: required("OIDC_JWKS_URI"),
        rolesClaim: process.env.OIDC_ROLES_CLAIM ?? "https://jazzu.steel/roles",
        empIdClaim: process.env.OIDC_EMP_ID_CLAIM ?? "https://jazzu.steel/emp_id",
      }
    : undefined;
  return {
    modes,
    oidc,
    serviceKeys: parseServiceKeys(process.env.SERVICE_KEYS),
  };
}

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`missing env ${name}`);
  return v;
}
