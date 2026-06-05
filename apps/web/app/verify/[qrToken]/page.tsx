import { apiGet, type VerifyResponse } from "../../../lib/api";
import { fmtDateTime } from "../../../lib/format";

export const dynamic = "force-dynamic";

export default async function VerifyPage({ params }: { params: { qrToken: string } }) {
  const v = await apiGet<VerifyResponse>(`/verify/${params.qrToken}`).catch(() => null);

  if (!v || !v.verified) {
    return (
      <div className="panel" style={{ borderColor: "var(--fail)", maxWidth: 560, margin: "40px auto" }}>
        <span className="badge badge-fail">unverified</span>
        <h2 style={{ marginTop: 8 }}>This MTC could not be verified</h2>
        <div className="muted">{v?.reason ?? "No certificate matches this token."}</div>
      </div>
    );
  }

  return (
    <div className="panel" style={{ maxWidth: 640, margin: "40px auto" }}>
      <span className="badge badge-ok">verified</span>
      <h1 className="mono" style={{ marginTop: 8 }}>{v.mtcNo}</h1>
      <div className="lede">Issued by Pulkit Metals Pvt. Ltd. — IS 1786.</div>
      <div className="kv">
        <div className="k">Bundle</div>      <div className="v mono">{v.bundleNo}</div>
        <div className="k">Heat</div>        <div className="v mono">{v.heatNo}</div>
        <div className="k">Grade</div>       <div className="v">{v.grade}</div>
        <div className="k">Diameter</div>    <div className="v">{v.diameterMm ?? "—"} mm</div>
        <div className="k">Bundle weight</div><div className="v">{v.bundleWeightKg ?? "—"} kg</div>
        <div className="k">Customer</div>    <div className="v">{v.customerName ?? "—"}</div>
        <div className="k">Issued at</div>   <div className="v">{fmtDateTime(v.issuedAt)}</div>
      </div>
      <p className="muted" style={{ marginTop: 16, fontSize: 12 }}>
        This page is a public verification surface. No internal IDs or
        operator data are exposed.
      </p>
    </div>
  );
}
