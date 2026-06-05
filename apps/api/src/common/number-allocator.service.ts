import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import {
  formatHeatNo,
  formatBilletNo,
  formatBarNo,
  formatBundleNo,
  istDateForUtc,
} from "@jazzu/domain";
import type { PlantCode } from "@jazzu/shared";
import { formatMtcNo } from "../modules/mtcs/mtc-no.js";

// Daily-per-plant entity-number allocator. Backed by a small counter
// table (`number_counters`) created on first allocation. Atomic via
// `INSERT ... ON CONFLICT DO UPDATE … RETURNING`. Same row keyed by
// (plant_code, ist_date, kind) for heats / billets / bars / bundles.

type Kind = "heat" | "billet" | "bar" | "bundle";

@Injectable()
export class NumberAllocator {
  constructor(private readonly prisma: PrismaService) {}

  // Lazy DDL — kept out of the Prisma schema because the table is purely
  // server-internal plumbing (no app code reads it directly).
  private async ensureTable(): Promise<void> {
    if (this.tableEnsured) return;
    await this.prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS number_counters (
        plant_code TEXT NOT NULL,
        ist_date   DATE NOT NULL,
        kind       TEXT NOT NULL,
        next_serial INT  NOT NULL DEFAULT 1,
        PRIMARY KEY (plant_code, ist_date, kind)
      );
    `);
    this.tableEnsured = true;
  }
  private tableEnsured = false;

  /** Returns the next serial for (plant, IST date of `at`, kind). Atomic. */
  private async nextSerial(plant: PlantCode, at: Date, kind: Kind): Promise<{ serial: number; istDate: Date }> {
    await this.ensureTable();
    const istDate = istDateForUtc(at);
    const dateOnly = new Date(Date.UTC(istDate.getUTCFullYear(), istDate.getUTCMonth(), istDate.getUTCDate()));
    const rows = await this.prisma.$queryRawUnsafe<{ next_serial: number }[]>(
      `INSERT INTO number_counters (plant_code, ist_date, kind, next_serial)
       VALUES ($1, $2::date, $3, 2)
       ON CONFLICT (plant_code, ist_date, kind)
       DO UPDATE SET next_serial = number_counters.next_serial + 1
       RETURNING next_serial - 1 AS next_serial`,
      plant,
      dateOnly.toISOString().slice(0, 10),
      kind,
    );
    return { serial: Number(rows[0]!.next_serial), istDate };
  }

  async allocateHeatNo(plant: PlantCode, at: Date): Promise<string> {
    const { serial, istDate } = await this.nextSerial(plant, at, "heat");
    return formatHeatNo(plant, istDate, serial);
  }
  async allocateBilletNo(plant: PlantCode, at: Date): Promise<string> {
    const { serial, istDate } = await this.nextSerial(plant, at, "billet");
    return formatBilletNo(plant, istDate, serial);
  }
  async allocateBarNo(plant: PlantCode, at: Date): Promise<string> {
    const { serial, istDate } = await this.nextSerial(plant, at, "bar");
    return formatBarNo(plant, istDate, serial);
  }
  async allocateBundleNo(plant: PlantCode, at: Date): Promise<string> {
    const { serial, istDate } = await this.nextSerial(plant, at, "bundle");
    return formatBundleNo(plant, istDate, serial);
  }

  /** MTC numbers are yearly-per-plant (not daily). prod.md §7. */
  async allocateMtcNo(plant: PlantCode, at: Date): Promise<string> {
    await this.ensureTable();
    const ist = istDateForUtc(at);
    const yearStart = new Date(Date.UTC(ist.getUTCFullYear(), 0, 1));
    const dateOnly = yearStart.toISOString().slice(0, 10);
    const rows = await this.prisma.$queryRawUnsafe<{ next_serial: number }[]>(
      `INSERT INTO number_counters (plant_code, ist_date, kind, next_serial)
       VALUES ($1, $2::date, 'mtc', 2)
       ON CONFLICT (plant_code, ist_date, kind)
       DO UPDATE SET next_serial = number_counters.next_serial + 1
       RETURNING next_serial - 1 AS next_serial`,
      plant,
      dateOnly,
    );
    return formatMtcNo(plant, ist.getUTCFullYear(), Number(rows[0]!.next_serial));
  }
}
