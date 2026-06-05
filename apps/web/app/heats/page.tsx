import Link from "next/link";
import { apiGet, type HeatRow } from "../../lib/api";
import { fmtTime, fmtKgAsTonnes } from "../../lib/format";

export const dynamic = "force-dynamic";

export default async function HeatsPage({
  searchParams,
}: {
  searchParams: { plant?: string };
}) {
  const plant = searchParams.plant ?? "SRK";
  const rows = await apiGet<HeatRow[]>(`/heats?plant=${plant}&take=100`);
  return (
    <>
      <h1>Heats — {plant}</h1>
      <div className="lede">
        Every heat tapped at this plant. Click a row to open the full
        genealogy, charge mix, and (M2) chemistry.
      </div>
      <div className="panel" style={{ padding: 0 }}>
        <table>
          <thead>
            <tr>
              <th>Heat no.</th>
              <th>Furnace</th>
              <th>Grade</th>
              <th>Tap (IST)</th>
              <th>Tap weight</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={6} className="muted" style={{ padding: 24 }}>
                No heats yet. Run <code>pnpm seed</code> to load canonical demos.
              </td></tr>
            )}
            {rows.map((h) => (
              <tr key={h.heatNo}>
                <td className="mono">
                  <Link href={`/heats/${h.heatNo}`}>{h.heatNo}</Link>
                </td>
                <td className="mono">{h.furnaceId}</td>
                <td>{h.gradeTarget}</td>
                <td>{fmtTime(h.tapAt)}</td>
                <td>{fmtKgAsTonnes(h.tapWeightKg)}</td>
                <td><StatusBadge status={h.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "tapped" ? "badge-ok" :
    status === "rejected" ? "badge-fail" :
    status === "charging" ? "badge-warn" : "badge-neutral";
  return <span className={`badge ${cls}`}>{status}</span>;
}
