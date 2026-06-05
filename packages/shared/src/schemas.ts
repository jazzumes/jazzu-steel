import { z } from "zod";
import {
  GRADES,
  HEAT_NO_REGEX,
  BUNDLE_NO_REGEX,
  BILLET_NO_REGEX,
  BAR_NO_REGEX,
  PLANT_CODES,
  SHIFT_CODES,
} from "./constants.js";

export const plantCodeSchema = z.enum(PLANT_CODES);
export const shiftCodeSchema = z.enum(SHIFT_CODES);
export const gradeSchema = z.enum(GRADES);

export const heatNoSchema   = z.string().regex(HEAT_NO_REGEX,   "expected HT-{PLANT}-YYYYMMDD-{serial}");
export const billetNoSchema = z.string().regex(BILLET_NO_REGEX, "expected BL-{PLANT}-YYYYMMDD-{serial}");
export const barNoSchema    = z.string().regex(BAR_NO_REGEX,    "expected BR-{PLANT}-YYYYMMDD-{serial}");
export const bundleNoSchema = z.string().regex(BUNDLE_NO_REGEX, "expected BN-{PLANT}-YYYYMMDD-{serial}");

// Weights — always integer kilograms across the wire (prompt.md §4).
export const weightKgSchema = z.number().int().nonnegative();

// Element symbol (C, Mn, Si, …).
export const elementSymbolSchema = z.string().regex(/^[A-Z][a-z]?$/, "expected element symbol like C, Mn, Si");

// ─── M1: Heat lifecycle DTOs ─────────────────────────────────────────────

export const createHeatSchema = z.object({
  plantCode: plantCodeSchema,
  furnaceId: z.string().min(1).max(16),
  gradeTarget: gradeSchema,
  operatorEmpId: z.string().min(1).max(16).optional(),
  heatStartAt: z.string().datetime({ offset: true }).optional(),
});
export type CreateHeatInput = z.infer<typeof createHeatSchema>;

export const addHeatChargeSchema = z.object({
  materialType: z.enum(["sponge_iron", "scrap_hms1", "scrap_hms2", "fe_si", "fe_mn", "fe_cr", "carbon"]),
  weightKg: weightKgSchema.min(1),
  materialLot: z.string().max(32).optional(),
  addedAt: z.string().datetime({ offset: true }).optional(),
});
export type AddHeatChargeInput = z.infer<typeof addHeatChargeSchema>;

export const tapHeatSchema = z.object({
  tapAt: z.string().datetime({ offset: true }).optional(),
  tapWeightKg: weightKgSchema.min(1),
  tapTempC: z.number().min(800).max(2000).optional(),
  tapToTapMin: z.number().int().min(1).max(720).optional(),
  energyKwh: z.number().min(0).optional(),
});
export type TapHeatInput = z.infer<typeof tapHeatSchema>;

// ─── M1: Billet / bar / bundle DTOs ──────────────────────────────────────

export const createBilletSchema = z.object({
  heatNo: heatNoSchema,
  crossSectionMm: z.string().max(16).optional(),
  lengthMm: z.number().int().positive().optional(),
  weightKg: weightKgSchema,
  castAt: z.string().datetime({ offset: true }).optional(),
});
export type CreateBilletInput = z.infer<typeof createBilletSchema>;

export const createBarSchema = z.object({
  billetNo: billetNoSchema,
  diameterMm: z.number().positive().max(60),
  grade: gradeSchema,
  lengthM: z.number().positive().max(20),
  weightKg: weightKgSchema,
  millLine: z.string().max(16).optional(),
  rolledAt: z.string().datetime({ offset: true }).optional(),
});
export type CreateBarInput = z.infer<typeof createBarSchema>;

export const createBundleSchema = z.object({
  plantCode: plantCodeSchema,
  grade: gradeSchema,
  diameterMm: z.number().positive().max(60),
  lengthM: z.number().positive().max(20),
  bundleWeightKg: weightKgSchema,
  bundleCount: z.number().int().min(1).max(200),
  bundledAt: z.string().datetime({ offset: true }).optional(),
});
export type CreateBundleInput = z.infer<typeof createBundleSchema>;

export const linkBarsToBundleSchema = z.object({
  barNos: z.array(barNoSchema).min(1),
});
export type LinkBarsToBundleInput = z.infer<typeof linkBarsToBundleSchema>;

// ─── M3: Quality + MTC DTOs ──────────────────────────────────────────────

export const submitMechTestSchema = z.object({
  bundleNo: bundleNoSchema,
  testedByEmpId: z.string().min(1).max(16),
  testedAt: z.string().datetime({ offset: true }).optional(),
  yieldMpa: z.number().positive().max(2000).optional(),
  utsMpa: z.number().positive().max(2500).optional(),
  utsYsRatio: z.number().positive().max(3).optional(),
  elongationPct: z.number().min(0).max(80).optional(),
  bendResult: z.enum(["pass", "fail"]).optional(),
  bendMandrel: z.string().max(8).optional(),
  rebendResult: z.enum(["pass", "fail"]).optional(),
  rebendMandrel: z.string().max(8).optional(),
  massPerMKg: z.number().positive().max(10).optional(),
  massVariationPct: z.number().min(-20).max(20).optional(),
  remarks: z.string().max(512).optional(),
});
export type SubmitMechTestInput = z.infer<typeof submitMechTestSchema>;

export const generateMtcSchema = z.object({
  bundleNo: bundleNoSchema,
  customerName: z.string().min(1).max(128),
  customerPo: z.string().min(1).max(64),
  challanNo: z.string().min(1).max(64),
  signedByEmpId: z.string().min(1).max(16),
});
export type GenerateMtcInput = z.infer<typeof generateMtcSchema>;

// ─── M4: Energy + biomass DTOs ───────────────────────────────────────────

export const energySampleSchema = z.object({
  time: z.string().datetime({ offset: true }),
  plantCode: plantCodeSchema,
  meterId: z.string().min(1).max(32),
  meterType: z.enum(["electrical", "oil", "biomass"]),
  value: z.number().nonnegative(),
  unit: z.enum(["kWh", "L", "kg"]),
  quality: z.enum(["ok", "estimated", "bad"]).optional(),
});
export const energyIngestSchema = z.object({
  edge_site: z.string().min(1).optional(),
  samples: z.array(energySampleSchema).min(1).max(2000),
});
export type EnergyIngestPayload = z.infer<typeof energyIngestSchema>;

export const biomassLogSchema = z.object({
  plantCode: plantCodeSchema,
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD"),
  biomassType: z.enum(["rice_husk", "groundnut_shell", "sawdust"]),
  quantityKg: z.number().int().positive(),
  recordedByEmpId: z.string().min(1).max(16),
  weighbridgeSlipNo: z.string().max(32).optional(),
});
export type BiomassLogInput = z.infer<typeof biomassLogSchema>;

// ─── M2 ingest payload (spec.md §4.1) ────────────────────────────────────
export const spectroIngestSchema = z.object({
  edge_site: z.string().min(1),
  heat_no: heatNoSchema.nullable(),
  sample_no: z.string().min(1),
  sampled_at: z.string().datetime({ offset: true }),
  instrument_id: z.string().min(1),
  elements: z.record(elementSymbolSchema, z.number()),
  raw_file_s3_key: z.string().optional(),
});
export type SpectroIngestPayload = z.infer<typeof spectroIngestSchema>;
