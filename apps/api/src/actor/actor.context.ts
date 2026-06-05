import { AsyncLocalStorage } from "node:async_hooks";

// R6 — every mutation gets an actor. M5 brings OIDC JWTs + service keys
// (see auth.middleware.ts); the `roles` array is authoritative for RBAC.

export interface Actor {
  empId: string;          // "EMP-0421", "svc:edge-srk", or "anon" on public GETs
  role?: string;          // first role for compat with pre-M5 audit rows
  roles: string[];        // full list (human roles + optional "service")
}

const storage = new AsyncLocalStorage<Actor>();

export function runWithActor<T>(actor: Actor, fn: () => T): T {
  return storage.run(actor, fn);
}

export function currentActor(): Actor {
  const a = storage.getStore();
  if (!a) {
    throw new Error("no actor in context — auth middleware not wired?");
  }
  return a;
}

export function tryCurrentActor(): Actor | undefined {
  return storage.getStore();
}
