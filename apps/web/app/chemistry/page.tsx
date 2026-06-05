import Link from "next/link";
import { apiGet, type TrackerRow } from "../../lib/api";
import { fmtDateTime } from "../../lib/format";

export const dynamic = "force-dynamic";

const ELEMENTS = ["C", "Mn", "Si", "S", "P", "Cu", "Cr", "Ni", "Mo"] as const;

export default async function ChemistryPage({
  searchParams,
}: {
  searchParams: { plant?: string };
}) {
  const plant = searchParams.plant ?? "SRK";
  const rows = await apiGet<TrackerRow[]>(`/spectro/tracker?plant=${plant}&take=100`);

  return (
    <>
      <h1>Chemistry tracker — {plant}</h1>
      <div className="lede">
        Last 100 readings, element-wise. Out-of-spec rows raise an alert
        the moment they're ingested. Click a heat number for full detail.
      </div>
      <div className="panel" style={{ padding: 0, overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              <th>Sampled (IST)</th>
              <th>Heat</th>
              <th>Furnace</th>
              <th>Grade</th>
              <th>Sample</th>
              <th>Verdict</th>
              {ELEMENTS.map((el) => <th key={el} className="mono">{el}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={6 + ELEMENTS.length} className="muted" style={{ padding: 24 }}>
                No readings yet. Drop an OES CSV into the watched folder.
              </td></tr>
            )}
            {rows.map((r) => {
              const byEl = new Map(r.elements.map((e) => [e.element, e]));
              return (
                <tr key={r.id}>
                  <td>{fmtDateTime(r.sampledAt)}</td>
                  <td className="mono">
                    {r.heatNo
                      ? <Link href={`/heats/${r.heatNo}`}>{r.heatNo}</Link>
                      : <span className="muted">unassigned</span>}
                  </td>
                  <td className="mono">{r.furnaceId ?? "—"}</td>
                  <td>{r.gradeTarget ?? "—"}</td>
                  <td className="mono">{r.sampleNo}</td>
                  <td><VerdictBadge v={r.verdict} /></td>
                  {ELEMENTS.map((el) => {
                    const e = byEl.get(el);
                    if (!e || e.valuePct === null) return <td key={el} className="muted">—</td>;
                    const cls =
                      e.status === "fail" ? "badge-fail" :
                      e.status === "warn" ? "badge-warn" : "";
                    return (
                      <td key={el} className="mono">
                        {cls ? <span className={`badge ${cls}`}>{e.valuePct.toFixed(3)}</span>
                             : e.valuePct.toFixed(3)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function VerdictBadge({ v }: { v: "ok" | "warn" | "out_of_spec" | null }) {
  if (!v) return <span className="badge badge-neutral">—</span>;
  const cls = v === "ok" ? "badge-ok" : v === "warn" ? "badge-warn" : "badge-fail";
  return <span className={`badge ${cls}`}>{v.replace("_", " ")}</span>;
}
