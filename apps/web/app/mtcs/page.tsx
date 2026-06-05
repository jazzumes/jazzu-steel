import Link from "next/link";
import { apiGet, type MtcRow } from "../../lib/api";
import { fmtDateTime } from "../../lib/format";
import GenerateMtcForm from "./generate-form";

export const dynamic = "force-dynamic";

export default async function MtcsPage({
  searchParams,
}: {
  searchParams: { plant?: string };
}) {
  const plant = searchParams.plant ?? "SRK";
  const rows = await apiGet<MtcRow[]>(`/mtcs?plant=${plant}&take=100`);
  return (
    <>
      <h1>Mill Test Certificates — {plant}</h1>
      <div className="lede">
        Auto-generated. R3 preconditions enforced server-side: bundle must
        be tested, mech must pass, chemistry must exist and be in spec, and
        customer/PO/challan must be supplied.
      </div>

      <GenerateMtcForm />

      <div className="panel" style={{ padding: 0, marginTop: 16 }}>
        <table>
          <thead>
            <tr>
              <th>MTC</th><th>Bundle</th><th>Heat</th><th>Customer</th>
              <th>PO</th><th>Status</th><th>Created (IST)</th><th></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={8} className="muted" style={{ padding: 24 }}>
                No MTCs yet — generate one above.
              </td></tr>
            )}
            {rows.map((m) => (
              <tr key={m.mtcNo}>
                <td className="mono"><Link href={`/mtcs/${m.mtcNo}`}>{m.mtcNo}</Link></td>
                <td className="mono">{m.bundleNo}</td>
                <td className="mono">{m.heatNo}</td>
                <td>{m.customerName ?? "—"}</td>
                <td>{m.customerPo ?? "—"}</td>
                <td><StatusBadge s={m.status} /></td>
                <td>{fmtDateTime(m.createdAt)}</td>
                <td>{m.status === "signed"
                  ? <a href={`http://localhost:3001/api/v1/mtcs/${m.mtcNo}/pdf`} target="_blank" rel="noreferrer">PDF</a>
                  : <span className="muted">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function StatusBadge({ s }: { s: MtcRow["status"] }) {
  const cls =
    s === "signed" ? "badge-ok" :
    s === "failed" ? "badge-fail" :
    "badge-warn";
  return <span className={`badge ${cls}`}>{s}</span>;
}
