// Intentionally left thin — auth resolution is done in auth.middleware.ts
// (middleware runs before guards AND can wrap the downstream pipeline in
// AsyncLocalStorage, which guards cannot). Role checks live in
// roles.guard.ts and read the actor out of ALS.

export {};
