import "./guard.js";
import { generateOesCsv, type OesCsvRow } from "./oes-csv.js";

// Canonical chemistry payloads + their CSV equivalents. Used by the M2
// integration tests AND by the local "drop a file in the watched folder"
// demo so what flows through the pipeline matches what the demo screens
// show. Numbers mirror prod.md §6 (heat 007) and prompt.md §7 (heat 009).

export interface MockChemPayload {
  edge_site: string;
  heat_no: string | null;
  sample_no: string;
  sampled_at: string;            // ISO with offset
  instrument_id: string;
  elements: Record<string, number>;
  raw_file_s3_key?: string;
}

const HEAT_007_HEALTHY: MockChemPayload = {
  edge_site: "srk",
  heat_no: "HT-SRK-20260422-007",
  sample_no: "S2",
  sampled_at: "2026-04-22T14:18:42+05:30",
  instrument_id: "bruker_q4_18_4412",
  elements: {
    C: 0.228, Mn: 0.758, Si: 0.182,
    S: 0.042, P: 0.038,
    Cu: 0.21, Cr: 0.11, Ni: 0.08, Mo: 0.02,
  },
};

const HEAT_009_OUT_OF_SPEC: MockChemPayload = {
  edge_site: "srk",
  heat_no: "HT-SRK-20260422-009",
  sample_no: "S2",
  sampled_at: "2026-04-22T17:14:07+05:30",
  instrument_id: "bruker_q4_18_4412",
  elements: {
    C: 0.231, Mn: 0.770, Si: 0.190,
    S: 0.047,                      // ← above 0.045 spec_max for Fe500D
    P: 0.038,
    Cu: 0.21, Cr: 0.12, Ni: 0.08, Mo: 0.02,
  },
};

export const MOCK_CHEM_PAYLOADS = {
  HEAT_007_HEALTHY,
  HEAT_009_OUT_OF_SPEC,
};

// CSV equivalents (Bruker Q4 layout).
export function chemPayloadAsCsv(p: MockChemPayload): string {
  const row: OesCsvRow = {
    sampleId: `${p.sample_no}-${(p.heat_no ?? "UNASSIGNED").replace("HT-", "HT")}`,
    sampledAt: new Date(p.sampled_at),
    method: "Fe-LowAlloy",
    elements: p.elements,
  };
  return generateOesCsv([row]);
}
