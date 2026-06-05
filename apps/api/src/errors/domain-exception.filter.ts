import { ArgumentsHost, Catch, ExceptionFilter, Logger } from "@nestjs/common";
import type { Response } from "express";
import { JazzuDomainError } from "./domain-error.js";

@Catch(JazzuDomainError)
export class JazzuDomainExceptionFilter implements ExceptionFilter {
  private readonly log = new Logger("JazzuDomain");

  catch(err: JazzuDomainError, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    this.log.warn(`${err.reason} — ${err.message}`);
    res.status(err.status).json({
      error: {
        reason: err.reason,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }
}
