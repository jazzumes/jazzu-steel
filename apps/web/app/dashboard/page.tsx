import { apiGet } from "../../lib/api";

export const dynamic = "force-dynamic";

interface GroupRow {
  plantCode: string;
  productionMtMtd: number;
  heatsMtd: number;
  avgKwhPerTonne: number | null;
  mtcsMtd: number;
  alertsMtd: number;
}

interface AlertRow {
  id: string;
  raisedAt: string;
  plantCode: string;
  kind: string;
  severity: string;
  entityId: string;
  summary: string;
}

export default async function DashboardPage() {
  const [group, alerts] = await Promise.all([
    apiGet<GroupRow[]>(`/dashboards/group?plants=SRK,PDY`).catch(() => [] as GroupRow[]),
    apiGet<AlertRow[]>(`/alerts?plant=SRK&take=10`).catch(() => [] as AlertRow[]),
  ]);

  return (
    <>
      <h1>Group dashboard</h1>
      <div className="lede">Pulkit TMT — month-to-date roll-up. Mirrors prod.md §9.</div>

      <div className="panel" style={{ padding: 0 }}>
        <table>
          <thead>
            <tr>
              <th>Plant</th>
              <th>Production MTD</th>
              <th>Heats MTD</th>
              <th>Avg kWh/MT</th>
              <th>MTCs MTD</th>
              <th>Alerts MTD</th>
            </tr>
          </thead>
          <tbody>
            {group.map((g) => (
              <tr key={g.plantCode}>
                <td><b>{g.plantCode}</b></td>
                <td className="mono">{g.productionMtMtd.toLocaleString("en-IN")} MT</td>
                <td className="mono">{g.heatsMtd}</td>
                <td className="mono">{g.avgKwhPerTonne ?? "—"}</td>
                <td className="mono">{g.mtcsMtd}</td>
                <td className="mono">
                  {g.alertsMtd > 0
                    ? <span className="badge badge-warn">{g.alertsMtd}</span>
                    : g.alertsMtd}
                </td>
              </tr>
            ))}
            {group.length === 0 && (
              <tr><td colSpan={6} className="muted" style={{ padding: 24 }}>
                No data yet for any configured plant.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h3>Recent alerts (SRK)</h3>
          <span className="muted">{alerts.length}</span>
        </div>
        {alerts.length === 0 ? (
          <p className="muted">No alerts in the last 24 hours.</p>
        ) : (
          <ul style={{ paddingLeft: 16, lineHeight: 1.7 }}>
            {alerts.map((a) => (
              <li key={a.id}>
                <span className={`badge ${a.severity === "crit" ? "badge-fail" : "badge-warn"}`}>
                  {a.severity}
                </span>
                {" "}
                <span className="mono">{a.entityId}</span>
                {" — "}{a.summary}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
