import { apiGet, type ShiftSummaryRow } from "../../lib/api";
import { fmtKg } from "../../lib/format";

export const dynamic = "force-dynamic";

export default async function EnergyPage({
  searchParams,
}: {
  searchParams: { plant?: string; date?: string };
}) {
  const plant = searchParams.plant ?? "SRK";
  const date = searchParams.date ?? "2026-04-22";  // canonical demo date
  const rows = await apiGet<ShiftSummaryRow[]>(`/dashboards/shift?plant=${plant}&date=${date}`);

  const totals = rows.reduce(
    (acc, r) => ({
      heats: acc.heats + r.heatsCompleted,
      kg: acc.kg + r.totalTappedKg,
      kwh: acc.kwh + r.totalFurnaceKwh,
    }),
    { heats: 0, kg: 0, kwh: 0 },
  );
  const dayKwhPerT = totals.kg > 0 ? Math.round((totals.kwh / (totals.kg / 1000)) * 100) / 100 : null;

  return (
    <>
      <h1>Energy — {plant} · {date}</h1>
      <div className="lede">
        Per-shift roll-up. Furnace kWh attributed to each heat by the
        attribution worker (R5) using the totaliser samples between
        heat start and tap.
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Day total</h3>
          <span className="muted">{totals.heats} heats · {fmtKg(totals.kg)} tapped</span>
        </div>
        <div className="kv" style={{ gridTemplateColumns: "200px 1fr" }}>
          <div className="k">Total furnace kWh</div>
          <div className="v">{totals.kwh.toLocaleString("en-IN")}</div>
          <div className="k">kWh / MT</div>
          <div className="v">
            <b>{dayKwhPerT ?? "—"}</b>
            <span className="muted" style={{ marginLeft: 8 }}>(plant best month: 672)</span>
          </div>
        </div>
      </div>

      <div className="panel" style={{ padding: 0 }}>
        <table>
          <thead>
            <tr>
              <th>Shift</th>
              <th>Heats</th>
              <th>Tapped</th>
              <th>Furnace kWh</th>
              <th>kWh / MT</th>
              <th>Biomass (kg, daily)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.shiftCode}>
                <td><b>{r.shiftCode}</b></td>
                <td className="mono">{r.heatsCompleted}</td>
                <td className="mono">{fmtKg(r.totalTappedKg)}</td>
                <td className="mono">{r.totalFurnaceKwh.toLocaleString("en-IN")}</td>
                <td className="mono">{r.kwhPerTonne ?? "—"}</td>
                <td className="mono">{r.biomassKg.toLocaleString("en-IN")}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="muted" style={{ padding: 24 }}>
                No heats tapped this date — pick another via ?date=YYYY-MM-DD.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
