"use client";

import { useState } from "react";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

export default function GenerateMtcForm() {
  const [form, setForm] = useState({
    bundleNo: "BN-SRK-20260422-0412",
    customerName: "Sree Constructions",
    customerPo: "PO-2026-0917",
    challanNo: "DC-SRK-04412",
    signedByEmpId: "EMP-0009",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ reason: string; message: string } | null>(null);
  const [ok, setOk] = useState<{ mtcNo: string; status: string } | null>(null);

  async function submit() {
    setBusy(true); setError(null); setOk(null);
    try {
      const res = await fetch(`${API_URL}/mtcs/generate`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-actor-emp-id": form.signedByEmpId },
        body: JSON.stringify(form),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.error ?? { reason: "unknown", message: `${res.status}` });
        return;
      }
      setOk(body);
    } finally {
      setBusy(false);
    }
  }

  function up<K extends keyof typeof form>(k: K, v: string) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  return (
    <div className="panel">
      <div className="panel-head"><h3>Generate MTC</h3></div>
      <div className="kv" style={{ gridTemplateColumns: "180px 1fr" }}>
        <div className="k">Bundle</div>      <div className="v"><F v={form.bundleNo}      o={(v) => up("bundleNo", v)} /></div>
        <div className="k">Customer</div>    <div className="v"><F v={form.customerName}  o={(v) => up("customerName", v)} /></div>
        <div className="k">PO</div>          <div className="v"><F v={form.customerPo}    o={(v) => up("customerPo", v)} /></div>
        <div className="k">Challan</div>     <div className="v"><F v={form.challanNo}     o={(v) => up("challanNo", v)} /></div>
        <div className="k">QA head Emp ID</div><div className="v"><F v={form.signedByEmpId} o={(v) => up("signedByEmpId", v)} /></div>
      </div>
      <div style={{ marginTop: 12 }}>
        <button onClick={submit} disabled={busy}>{busy ? "Queueing…" : "Generate"}</button>
      </div>
      {error && (
        <div style={{ marginTop: 12 }}>
          <span className="badge badge-fail">{error.reason}</span>
          <span style={{ marginLeft: 8 }}>{error.message}</span>
        </div>
      )}
      {ok && (
        <div style={{ marginTop: 12 }}>
          <span className="badge badge-ok">queued</span>
          <span style={{ marginLeft: 8 }}>
            <Link href={`/mtcs/${ok.mtcNo}`} className="mono">{ok.mtcNo}</Link>
            {" "}— refresh in a few seconds for the signed PDF.
          </span>
        </div>
      )}
    </div>
  );
}

function F({ v, o }: { v: string; o: (s: string) => void }) {
  return <input type="text" value={v} onChange={(e) => o(e.target.value)} />;
}
