import { SetMetadata } from "@nestjs/common";
import type { Role } from "./roles.js";

export const ROLES_META = "jazzu:roles";

/**
 * Attach to a controller or handler. The request passes if the actor
 * has AT LEAST ONE of the listed roles. `admin` implicitly passes every
 * check. Service principals pass ONLY when the list includes "service"
 * (or "admin").
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_META, roles);

export const PUBLIC_META = "jazzu:public";
export const Public = () => SetMetadata(PUBLIC_META, true);
