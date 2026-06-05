// Every domain failure extends JazzuDomainError. The global filter maps
// these to HTTP responses with a stable `reason` code (prompt.md §4 errors,
// R3 spec). Generic 500s are bugs; throw a typed error instead.

export type ErrorReason =
  | "heat_immutable_field"          // R1
  | "heat_not_found"
  | "heat_invalid_status_for_op"
  | "heat_already_tapped"
  | "billet_not_found"
  | "bar_not_found"
  | "bundle_not_found"
  | "orphan_bar"                    // R2
  | "orphan_bundle"                 // R2
  | "bundle_already_finalized"
  | "bundle_not_tested"             // R3
  | "mech_failed"                   // R3
  | "chemistry_missing"             // R3
  | "chemistry_out_of_spec"         // R3
  | "missing_customer_info"         // R3
  | "mtc_not_found"
  | "mtc_pdf_not_ready"
  | "validation_failed";

export class JazzuDomainError extends Error {
  constructor(
    public readonly reason: ErrorReason,
    message: string,
    public readonly status: number = 422,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "JazzuDomainError";
  }
}

export class NotFoundDomainError extends JazzuDomainError {
  constructor(reason: ErrorReason, message: string, details?: Record<string, unknown>) {
    super(reason, message, 404, details);
  }
}
