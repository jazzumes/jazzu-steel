import { Injectable } from "@nestjs/common";
import type { MechSpec } from "@jazzu/domain";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class GradeMechSpecsService {
  private cache: Promise<Record<string, MechSpec>> | null = null;
  constructor(private readonly prisma: PrismaService) {}

  invalidate(): void { this.cache = null; }

  private load(): Promise<Record<string, MechSpec>> {
    if (!this.cache) {
      this.cache = this.prisma.gradeMechSpec.findMany().then((rows) => {
        const out: Record<string, MechSpec> = {};
        for (const r of rows) {
          out[r.grade] = {
            yieldMinMpa: r.yieldMinMpa ? Number(r.yieldMinMpa) : null,
            utsMinMpa: r.utsMinMpa ? Number(r.utsMinMpa) : null,
            utsYsRatioMin: r.utsYsRatioMin ? Number(r.utsYsRatioMin) : null,
            elongationMinPct: r.elongationMinPct ? Number(r.elongationMinPct) : null,
            bendMandrel: r.bendMandrel,
            rebendMandrel: r.rebendMandrel,
          };
        }
        return out;
      });
    }
    return this.cache;
  }

  async specFor(grade: string): Promise<MechSpec | null> {
    const map = await this.load();
    return map[grade] ?? null;
  }
}
