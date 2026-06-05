import Link from "next/link";
import { apiGet, type HeatDetail, type ChemistryReading, type EnergyAttribution } from "../../../lib/api";
import { fmtDateTime, fmtKg, fmtKgAsTonnes } from "../../../lib/format";

export const dynamic = "force-dynamic";

interface Billet { billetNo: string; weightKg: number | null; crossSectionMm: string | null; status: string }

export default async function HeatDetailPage({ params }: { params: { heatNo: string } }) {
  const heatNo = decodeURIComponent(params.heatNo);
  const heat = await apiGet<HeatDetail>(`/heats/${heatNo}`);
  const [billets, chemistry, energy] = await Promise.all([
    apiGet<Billet[]>(`/billets?heat=${heatNo}`).catch(() => [] as Billet[]),
    apiGet<ChemistryReading[]>(`/heats/${heatNo}/chemistry`).catch(() => [] as ChemistryReading[]),
    apiGet<EnergyAttribution>(`/energy/heat/${heatNo}`).catch(() => ({ heatNo, computed: false } as EnergyAttribution)),
  ]);

  return (
    <>
      <Link href="/heats" className="muted">← all heats</Link>
      <h1 className="mono" style={{ marginTop: 8 }}>{heat.heatNo}</h1>
      <div className="lede">
        Heat detail · {heat.plantCode} · {heat.furnaceId} · grade {heat.gradeTarget} · shift {heat.shiftCode}
      </div>

      <div className="panel">
        <div className="panel-head"><h3>Heat overview</h3></div>
        <div className="kv">
          <div className="k">Heat start</div>      <div className="v">{fmtDateTime(heat.heatStartAt)}</div>
          <div className="k">Tap</div>             <div className="v">{fmtDateTime(heat.tapAt)}</div>
          <div className="k">Tap weight</div>      <div className="v">{fmtKgAsTonnes(heat.tapWeightKg)} ({fmtKg(heat.tapWeightKg)})</div>
          <div className="k">Operator</div>        <div className="v">{heat.operatorEmpId ?? "—"}</div>
          <div className="k">Status</div>          <div className="v">{heat.status}</div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Charge mix</h3>
          <span className="muted">{heat.charges.length} entries</span>
        </div>
        {heat.charges.length === 0 ? (
          <p className="muted">No charge recorded.</p>
        ) : (
          <table>
            <thead><tr><th>Material</th><th>Lot</th><th>Weight</th><th>Added (IST)</th></tr></thead>
            <tbody>
              {heat.charges.map((c) => (
                <tr key={c.id}>
                  <td>{c.materialType}</td>
                  <td className="mono">{c.materialLot ?? "—"}</td>
                  <td>{fmtKg(c.weightKg)}</td>
                  <td>{fmtDateTime(c.addedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ChemistryPanel readings={chemistry} />

      <EnergyPanel energy={energy} tapWeightKg={heat.tapWeightKg} />

      <div className="panel">
        <div className="panel-head">
          <h3>Downstream genealogy</h3>
          <span className="muted">{billets.length} billet{billets.length === 1 ? "" : "s"}</span>
        </div>
        {billets.length === 0 ? (
          <p className="muted">No billets cast from this heat yet.</p>
        ) : (
          <div>
            <div className="tree-leaf"><b>HEAT</b> {heat.heatNo}</div>
            {billets.map((b) => (
              <div key={b.billetNo} className="tree-node">
                <div className="tree-leaf">
                  <b>BILLET</b> <span className="mono">{b.billetNo}</span>{" "}
                  <span className="muted">· {b.crossSectionMm ?? "—"} · {fmtKg(b.weightKg)} · {b.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function EnergyPanel({ energy, tapWeightKg }: { energy: EnergyAttribution; tapWeightKg: number | null }) {
  if (!energy.computed) {
    return (
      <div className="panel">
        <div className="panel-head"><h3>Energy</h3></div>
        <p className="muted">
          No attribution computed yet. The worker recomputes every 60 seconds for
          recently tapped heats. If the kWh meter has no samples in the heat
          window, the heat stays unattributed until late samples arrive.
        </p>
      </div>
    );
  }
  const tonnes = tapWeightKg ? tapWeightKg / 1000 : null;
  return (
    <div className="panel">
      <div className="panel-head">
        <h3>Energy</h3>
        <span className="muted">computed {fmtDateTime(energy.computedAt)}</span>
      </div>
      <div className="kv">
        <div className="k">Furnace kWh</div>
        <div className="v"><b>{energy.furnaceKwh?.toLocaleString("en-IN") ?? "—"}</b></div>
        <div className="k">kWh / MT</div>
        <div className="v"><b>{energy.kwhPerTonne ?? "—"}</b></div>
        <div className="k">Tap weight</div>
        <div className="v">{tonnes ? `${tonnes.toFixed(2)} MT` : "—"}</div>
      </div>
    </div>
  );
}

function ChemistryPanel({ readings }: { readings: ChemistryReading[] }) {
  if (readings.length === 0) {
    return (
      <div className="panel">
        <div className="panel-head"><h3>Chemistry</h3></div>
        <p className="muted">No spectrometer readings attached yet. Drop an OES export into the watched folder, or attach a queued reading from the lab tablet.</p>
      </div>
    );
  }
  return (
    <div className="panel">
      <div className="panel-head">
        <h3>Chemistry</h3>
        <span className="muted">{readings.length} sample{readings.length === 1 ? "" : "s"}</span>
      </div>
      {readings.map((r) => (
        <div key={r.id} style={{ marginBottom: 12 }}>
          <div style={{ marginBottom: 6 }}>
            <span className="mono"><b>Sample {r.sampleNo}</b></span>
            <span className="muted">{" "}· {fmtDateTime(r.sampledAt)} · {r.instrumentId ?? "—"} · stage {r.sampleStage}</span>
            {" "}<VerdictBadge v={r.verdict} />
          </div>
          <table>
            <thead>
              <tr><th>Element</th><th>Value (%)</th><th>Spec min</th><th>Spec max</th><th>Status</th></tr>
            </thead>
            <tbody>
              {r.elements.map((e) => (
                <tr key={e.element}>
                  <td className="mono"><b>{e.element}</b></td>
                  <td>{e.valuePct?.toFixed(3) ?? "—"}</td>
                  <td>{e.specMinPct?.toFixed(3) ?? "—"}</td>
                  <td>{e.specMaxPct?.toFixed(3) ?? "—"}</td>
                  <td><ElementStatusBadge s={e.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

function VerdictBadge({ v }: { v: "ok" | "warn" | "out_of_spec" | null }) {
  if (!v) return <span className="badge badge-neutral">unassigned</span>;
  const cls = v === "ok" ? "badge-ok" : v === "warn" ? "badge-warn" : "badge-fail";
  return <span className={`badge ${cls}`}>{v.replace("_", " ")}</span>;
}

function ElementStatusBadge({ s }: { s: "ok" | "warn" | "fail" | null }) {
  if (!s) return <span className="muted">—</span>;
  const cls = s === "ok" ? "badge-ok" : s === "warn" ? "badge-warn" : "badge-fail";
  return <span className={`badge ${cls}`}>{s}</span>;
}
