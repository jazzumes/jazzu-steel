import "./guard.js";

// Bruker Q4 typical CSV layout (spec.md §4.1) — used by the M2 file-watcher
// integration tests and the local "drop a file in the watched folder" demo.
//
//   Sample ID,Date,Time,Method,C,Mn,Si,S,P,Cu,Cr,Ni,Mo

export interface OesCsvRow {
  sampleId: string;
  sampledAt: Date;
  method: string;
  elements: Record<string, number>;
}

const HEADER = "Sample ID,Date,Time,Method,C,Mn,Si,S,P,Cu,Cr,Ni,Mo";

export function generateOesCsv(rows: OesCsvRow[]): string {
  const lines = [HEADER];
  for (const r of rows) {
    const d = r.sampledAt;
    const dd = String(d.getUTCDate()).padStart(2, "0");
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const yyyy = d.getUTCFullYear();
    const time = d.toISOString().slice(11, 19);
    const e = r.elements;
    lines.push(
      [
        r.sampleId,
        `${dd}/${mm}/${yyyy}`,
        time,
        r.method,
        e["C"], e["Mn"], e["Si"], e["S"], e["P"],
        e["Cu"], e["Cr"], e["Ni"], e["Mo"],
      ].join(","),
    );
  }
  return lines.join("\n") + "\n";
}
