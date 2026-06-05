// Roles per prompt.md §4. Service principals are a separate, parallel
// dimension — workers + edge agent get a `service` role on their token
// (so guards can require human roles like operator vs. machine roles
// like svc:edge without confusion).

export const HUMAN_ROLES = [
  "operator",
  "lab_chemist",
  "qc_tech",       // splits out of lab_chemist for the mech-test entry flow
  "qa_head",
  "plant_head",
  "dispatch",
  "promoter",
  "admin",
] as const;

export type HumanRole = (typeof HUMAN_ROLES)[number];

export const SERVICE_ROLE = "service" as const;
export type ServiceRole = typeof SERVICE_ROLE;

export type Role = HumanRole | ServiceRole;

export function isHumanRole(r: string): r is HumanRole {
  return (HUMAN_ROLES as readonly string[]).includes(r);
}
