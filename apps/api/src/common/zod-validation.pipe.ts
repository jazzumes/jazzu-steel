import { PipeTransform, Injectable, ArgumentMetadata } from "@nestjs/common";
import type { ZodSchema } from "zod";
import { JazzuDomainError } from "../errors/domain-error.js";

// Bridges zod schemas (shared with the frontend via @jazzu/shared) into
// Nest pipes. Validation failures throw a typed JazzuDomainError so they
// flow through the global filter as 422s with structured detail.

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema: ZodSchema) {}

  transform(value: unknown, _meta: ArgumentMetadata): unknown {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      throw new JazzuDomainError(
        "validation_failed",
        "request body failed validation",
        422,
        { issues: parsed.error.issues },
      );
    }
    return parsed.data;
  }
}
