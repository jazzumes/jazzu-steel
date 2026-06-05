// Tiny fetch wrapper used by integration tests. Tags every request with
// an actor + role so M5's RolesGuard accepts it. The default actor is
// admin so legacy tests (M1–M4) keep working without rewrites.

export interface ApiResponse<T> {
  status: number;
  body: T;
}

export interface ClientOpts {
  defaultActor?: string;
  defaultRole?: string;
}

export function makeClient(baseUrl: string, defaultActorOrEmpId: string | ClientOpts = "EMP-TEST") {
  const opts: Required<ClientOpts> = typeof defaultActorOrEmpId === "string"
    ? { defaultActor: defaultActorOrEmpId, defaultRole: "admin" }
    : { defaultActor: defaultActorOrEmpId.defaultActor ?? "EMP-TEST",
        defaultRole: defaultActorOrEmpId.defaultRole ?? "admin" };

  async function call<T = unknown>(
    method: string, path: string, body?: unknown,
    actorOrOverrides?: string | { actor?: string; role?: string; serviceKey?: string },
  ): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = { "content-type": "application/json" };
    let actor = opts.defaultActor;
    let role = opts.defaultRole;
    let serviceKey: string | undefined;

    if (typeof actorOrOverrides === "string") {
      actor = actorOrOverrides;
    } else if (actorOrOverrides) {
      if (actorOrOverrides.actor) actor = actorOrOverrides.actor;
      if (actorOrOverrides.role !== undefined) role = actorOrOverrides.role;
      if (actorOrOverrides.serviceKey) serviceKey = actorOrOverrides.serviceKey;
    }

    if (serviceKey) {
      headers["x-service-key"] = serviceKey;
    } else {
      headers["x-actor-emp-id"] = actor;
      if (role) headers["x-actor-role"] = role;
    }

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let parsed: unknown = undefined;
    if (text) {
      try { parsed = JSON.parse(text); } catch { parsed = text; }
    }
    return { status: res.status, body: parsed as T };
  }

  type Override = string | { actor?: string; role?: string; serviceKey?: string } | undefined;
  return {
    get:   <T>(p: string, ovr?: Override)                    => call<T>("GET",   p, undefined, ovr),
    post:  <T>(p: string, body: unknown, ovr?: Override)     => call<T>("POST",  p, body, ovr),
    patch: <T>(p: string, body: unknown, ovr?: Override)     => call<T>("PATCH", p, body, ovr),
  };
}
