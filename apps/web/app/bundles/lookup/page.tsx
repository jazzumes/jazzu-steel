"use client";

import { useState } from "react";
import Link from "next/link";
import type { GenealogyResponse } from "../../../lib/api";
import { fmtDateTime, fmtKg } from "../../../lib/format";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

export default function BundleLookupPage() {
  const [bundleNo, setBundleNo] = useState("");
  const [data, setData] = useState<GenealogyResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function lookup(no?: string) {
    const target = (no ?? bundleNo).trim().toUpperCase();
    if (!target) return;
    setBundleNo(target);
    setLoading(true); setError(null); setData(null);
    try {
      const res = await fetch(`${API_URL}/bundles/${encodeURIComponent(target)}/genealogy`, { cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body?.error?.message ?? `lookup failed (${res.status})`);
        return;
      }
      setData(await res.json());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <h1>Bundle lookup</h1>
      <div className="lede">
        Paste any bundle number to trace it back through rolling, casting,
        heat, and charge mix — in under 3 seconds. Complaint-resolution flow.
      </div>

      <div className="panel">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            type="text"
            placeholder="BN-SRK-YYYYMMDD-XXXX"
            value={bundleNo}
            onChange={(e) => setBundleNo(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && lookup()}
            autoFocus
          />
          <button onClick={() => lookup()} disabled={loading}>
            {loading ? "Tracing…" : "Trace"}
          </button>
        </div>
        <div className="muted" style={{ marginTop: 12, fontSize: 12 }}>
          Try:{" "}
          <a onClick={() => lookup("BN-SRK-20260422-0412")} style={{ cursor: "pointer" }}>
            BN-SRK-20260422-0412
          </a>
        </div>
      </div>

      {error && (
        <div className="panel" style={{ borderColor: "var(--fail)" }}>
          <span className="badge badge-fail">error</span>
          <div style={{ marginTop: 8 }}>{error}</div>
        </div>
      )}

      {data && data.chain.length > 0 && (
        <div className="panel">
          <div className="panel-head">
            <h3>Genealogy for {data.bundleNo}</h3>
            <span className="muted">
              {data.grade} · {String(data.diameterMm ?? "—")} mm · {fmtKg(data.bundleWeightKg ?? null)}
            </span>
          </div>
          {data.chain.map((row, i) => (
            <div key={i} className="tree-node">
              <div className="tree-leaf">
                <b>BAR</b> <span className="mono">{row.bar.barNo}</span>{" "}
                <span className="muted">· rolled {fmtDateTime(row.bar.rolledAt)}</span>
              </div>
              <div className="tree-node">
                <div className="tree-leaf">
                  <b>BILLET</b> <span className="mono">{row.billet.billetNo}</span>{" "}
                  <span className="muted">· cast {fmtDateTime(row.billet.castAt)}</span>
                </div>
                <div className="tree-node">
                  <div className="tree-leaf">
                    <b>HEAT</b>{" "}
                    <Link href={`/heats/${row.heat.heatNo}`} className="mono">{row.heat.heatNo}</Link>
                    <span className="muted">
                      {" "}· {row.heat.furnaceId} · grade {row.heat.gradeTarget}
                      {" "}· tap {fmtDateTime(row.heat.tapAt)}
                      {row.heat.operatorEmpId ? ` · operator ${row.heat.operatorEmpId}` : ""}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {data && data.chain.length === 0 && (
        <div className="panel">
          <span className="badge badge-warn">empty</span>
          <div className="muted" style={{ marginTop: 8 }}>
            Bundle {data.bundleNo} exists but has no bars linked yet.
          </div>
        </div>
      )}
    </>
  );
}
