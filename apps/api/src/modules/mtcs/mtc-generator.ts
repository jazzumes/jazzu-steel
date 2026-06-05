import { Injectable, Inject } from "@nestjs/common";

// Abstraction so the API doesn't depend on BullMQ/Puppeteer at compile
// time. Production wiring (M3) will inject a BullMQ-backed implementation
// from apps/worker over a queue; tests inject an inline implementation
// that runs the worker code in-process.

export const MTC_GENERATOR = Symbol("MTC_GENERATOR");

export interface MtcGenerator {
  /** Schedule (or run inline) generation of the MTC PDF for `mtcNo`. */
  enqueue(mtcNo: string): Promise<void>;
}
