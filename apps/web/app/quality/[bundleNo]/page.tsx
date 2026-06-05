"use client";

import { useState } from "react";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

export default function MechTestPage({ params }: { params: { bundleNo: string } }) {
  const bundleNo = decodeURIComponent(params.bundleNo);
  const [form, setForm] = useState({
    testedByEmpId: "EMP-0118",
    yieldMpa: "527", utsMpa: "614", elongationPct: "18.4",
    bendResult: "pass", bendMandrel: "3d",
    rebendResult: "pass", rebendMandrel: "5d",
    massPerMKg: "0.888", massVariationPct: "-0.3",
    remarks: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<unknown | null>(null);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function submit() {
    setSubmitting(true); setError(null); setResult(null);
    try {
      const payload = {
        bundleNo,
        testedByEmpId: form.testedByEmpId,
        yieldMpa: Number(form.yieldMpa),
        utsMpa: Number(form.utsMpa),
        elongationPct: Number(form.elongationPct),
        bendResult: form.bendResult,
        bendMandrel: form.bendMandrel,
        rebendResult: form.rebendResult,
        rebendMandrel: form.rebendMandrel,
        massPerMKg: Number(form.massPerMKg),
        massVariationPct: Number(form.massVariationPct),
        remarks: form.remarks || undefined,
      };
      const res = await fetch(`${API_URL}/mech-tests`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-actor-emp-id": form.testedByEmpId },
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message ?? "submission failed");
      setResult(body);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Link href="/heats" className="muted">← back</Link>
      <h1>Mechanical test entry</h1>
      <div className="lede">Bundle <span className="mono">{bundleNo}</span> · IS 1786 ranges enforced server-side.</div>
      <div className="panel">
        <div className="kv" style={{ gridTemplateColumns: "180px 1fr" }}>
          <div className="k">Tested by (Emp ID)</div>
          <div className="v"><Field v={form.testedByEmpId} on={(v) => set("testedByEmpId", v)} /></div>
          <div className="k">Yield (MPa)</div>
          <div className="v"><Field v={form.yieldMpa} on={(v) => set("yieldMpa", v)} /></div>
          <div className="k">UTS (MPa)</div>
          <div className="v"><Field v={form.utsMpa} on={(v) => set("utsMpa", v)} /></div>
          <div className="k">Elongation (%)</div>
          <div className="v"><Field v={form.elongationPct} on={(v) => set("elongationPct", v)} /></div>
          <div className="k">Bend</div>
          <div className="v">
            <select value={form.bendResult} onChange={(e) => set("bendResult", e.target.value)}>
              <option value="pass">pass</option><option value="fail">fail</option>
            </select>
            {" "}mandrel <Field v={form.bendMandrel} on={(v) => set("bendMandrel", v)} small />
          </div>
          <div className="k">Re-bend</div>
          <div className="v">
            <select value={form.rebendResult} onChange={(e) => set("rebendResult", e.target.value)}>
              <option value="pass">pass</option><option value="fail">fail</option>
            </select>
            {" "}mandrel <Field v={form.rebendMandrel} on={(v) => set("rebendMandrel", v)} small />
          </div>
          <div className="k">Mass per metre (kg)</div>
          <div className="v"><Field v={form.massPerMKg} on={(v) => set("massPerMKg", v)} /></div>
          <div className="k">Mass variation (%)</div>
          <div className="v"><Field v={form.massVariationPct} on={(v) => set("massVariationPct", v)} /></div>
          <div className="k">Remarks</div>
          <div className="v"><Field v={form.remarks} on={(v) => set("remarks", v)} /></div>
        </div>
        <div style={{ marginTop: 16 }}>
          <button onClick={submit} disabled={submitting}>
            {submitting ? "Saving…" : "Submit test"}
          </button>
        </div>
      </div>

      {error && <div className="panel" style={{ borderColor: "var(--fail)" }}>
        <span className="badge badge-fail">error</span>
        <div style={{ marginTop: 8 }}>{error}</div>
      </div>}

      {result !== null && (
        <div className="panel">
          <div className="panel-head"><h3>Server response</h3></div>
          <pre className="mono" style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(result, null, 2)}</pre>
          <div style={{ marginTop: 8 }}>
            Now go to <Link href="/mtcs">/mtcs</Link> to generate the certificate.
          </div>
        </div>
      )}
    </>
  );
}

function Field({ v, on, small }: { v: string; on: (s: string) => void; small?: boolean }) {
  return (
    <input type="text" value={v} onChange={(e) => on(e.target.value)}
           style={{ minWidth: small ? 80 : 220, ...(small ? { padding: "8px 10px", minHeight: 36 } : {}) }} />
  );
}
