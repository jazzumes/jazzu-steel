import { Injectable } from "@nestjs/common";
import { evaluateElement, type ElementSpec, type ElementStatus } from "@jazzu/domain";
import { GradeSpecsRepository } from "./grade-specs.repository.js";

// R4 enforcement layer. Grade specs come from the seed table and are
// considered immutable for the lifetime of a process. If they ever change
// at runtime, call invalidate() to force a reload on next read.

interface SpecMap {
  // grade -> element -> spec
  [grade: string]: Record<string, ElementSpec>;
}

@Injectable()
export class GradeSpecsService {
  private cache: Promise<SpecMap> | null = null;

  constructor(private readonly repo: GradeSpecsRepository) {}

  invalidate(): void { this.cache = null; }

  private load(): Promise<SpecMap> {
    if (!this.cache) {
      this.cache = this.repo.findAll().then((rows) => {
        const out: SpecMap = {};
        for (const r of rows) {
          (out[r.grade] ??= {})[r.element] = {
            element: r.element,
            specMinPct: r.specMinPct ? Number(r.specMinPct) : null,
            specMaxPct: r.specMaxPct ? Number(r.specMaxPct) : null,
            warnMarginPct: r.warnMarginPct ? Number(r.warnMarginPct) : null,
          };
        }
        return out;
      });
    }
    return this.cache;
  }

  /** Look up the spec for one (grade, element). Null if no spec exists. */
  async specFor(grade: string, element: string): Promise<ElementSpec | null> {
    const m = await this.load();
    return m[grade]?.[element] ?? null;
  }

  /** Evaluate an element value. If no spec exists for this (grade, element), returns "ok". */
  async evaluate(grade: string, element: string, value: number): Promise<ElementStatus> {
    const spec = await this.specFor(grade, element);
    if (!spec) return "ok";
    return evaluateElement(value, spec);
  }
}
