import Link from "next/link";
import { apiGet, type MtcRow } from "../../../lib/api";
import { fmtDateTime } from "../../../lib/format";

export const dynamic = "force-dynamic";

export default async function MtcDetailPage({ params }: { params: { mtcNo: string } }) {
  const mtcNo = decodeURIComponent(params.mtcNo);
  const m = await apiGet<MtcRow>(`/mtcs/${mtcNo}`);

  return (
    <>
      <Link href="/mtcs" className="muted">← all MTCs</Link>
      <h1 className="mono" style={{ marginTop: 8 }}>{m.mtcNo}</h1>
      <div className="lede">Status: <StatusBadge s={m.status} /></div>

      <div className="panel">
        <div className="panel-head"><h3>Details</h3></div>
        <div className="kv">
          <div className="k">Bundle</div>     <div className="v mono">{m.bundleNo}</div>
          <div className="k">Heat</div>       <div className="v mono">{m.heatNo}</div>
          <div className="k">Customer</div>   <div className="v">{m.customerName ?? "—"}</div>
          <div className="k">PO</div>         <div className="v">{m.customerPo ?? "—"}</div>
          <div className="k">Challan</div>    <div className="v">{m.challanNo ?? "—"}</div>
          <div className="k">Signed by</div>  <div className="v">{m.signedByEmpId ?? "—"}</div>
          <div className="k">Signed at</div>  <div className="v">{fmtDateTime(m.signedAt)}</div>
          <div className="k">Verify URL</div> <div className="v"><Link href={`/verify/${m.qrToken}`}>/verify/{m.qrToken}</Link></div>
        </div>
        {m.failureReason && (
          <div style={{ marginTop: 12 }}>
            <span className="badge badge-fail">render failed</span>
            <pre className="mono" style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{m.failureReason}</pre>
          </div>
        )}
      </div>

      {m.status === "signed" && (
        <div className="panel">
          <div className="panel-head"><h3>PDF</h3></div>
          <iframe
            src={`http://localhost:3001/api/v1/mtcs/${m.mtcNo}/pdf`}
            style={{ width: "100%", height: 600, border: 0, background: "#fff" }}
            title={m.mtcNo}
          />
        </div>
      )}
    </>
  );
}

function StatusBadge({ s }: { s: MtcRow["status"] }) {
  const cls = s === "signed" ? "badge-ok" : s === "failed" ? "badge-fail" : "badge-warn";
  return <span className={`badge ${cls}`}>{s}</span>;
}
