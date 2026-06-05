import Link from "next/link";
import { apiGet } from "../../../lib/api";
import { fmtDateTime } from "../../../lib/format";

export const dynamic = "force-dynamic";

interface AuditRow {
  id: string;
  occurredAt: string;
  actorEmpId: string;
  actorRole: string | null;
  entityType: string;
  entityId: string;
  action: string;
  diff: unknown;
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: { entity?: string; entityType?: string; actor?: string };
}) {
  const qs = new URLSearchParams();
  if (searchParams.entity) qs.set("entity", searchParams.entity);
  if (searchParams.entityType) qs.set("entityType", searchParams.entityType);
  if (searchParams.actor) qs.set("actor", searchParams.actor);
  qs.set("take", "200");

  let rows: AuditRow[] = [];
  let error: string | null = null;
  try {
    rows = await apiGet<AuditRow[]>(`/audit?${qs.toString()}`);
  } catch (e) {
    error = (e as Error).message;
  }

  return (
    <>
      <h1>Audit log</h1>
      <div className="lede">
        Every mutation to heats, mech tests, spectro readings, and MTCs.
        Admin-only. Workers attribute to <code>svc:&lt;name&gt;</code>.
      </div>

      <div className="panel">
        <form method="get" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input type="text" name="entityType" placeholder="entityType (heat|mtc|…)" defaultValue={searchParams.entityType ?? ""} />
          <input type="text" name="entity" placeholder="entityId" defaultValue={searchParams.entity ?? ""} />
          <input type="text" name="actor" placeholder="actorEmpId" defaultValue={searchParams.actor ?? ""} />
          <button type="submit">Filter</button>
        </form>
      </div>

      {error && (
        <div className="panel" style={{ borderColor: "var(--fail)" }}>
          <span className="badge badge-fail">error</span>
          <div style={{ marginTop: 8 }}>{error}</div>
          <div className="muted" style={{ marginTop: 6, fontSize: 12 }}>
            (likely 403 — only admin role can read audit. In dev mode set
            <code> x-actor-role: admin</code>.)
          </div>
        </div>
      )}

      <div className="panel" style={{ padding: 0 }}>
        <table>
          <thead>
            <tr>
              <th>Occurred (IST)</th>
              <th>Actor</th>
              <th>Role</th>
              <th>Entity</th>
              <th>Action</th>
              <th>Diff</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && !error && (
              <tr><td colSpan={6} className="muted" style={{ padding: 24 }}>
                No matching audit rows.
              </td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{fmtDateTime(r.occurredAt)}</td>
                <td className="mono">{r.actorEmpId}</td>
                <td>{r.actorRole ?? "—"}</td>
                <td>
                  <span className="badge badge-neutral">{r.entityType}</span>
                  {" "}
                  <Link href={entityLinkFor(r.entityType, r.entityId)} className="mono">{r.entityId}</Link>
                </td>
                <td>{r.action}</td>
                <td>
                  <details>
                    <summary className="muted">show</summary>
                    <pre className="mono" style={{
                      margin: 0, padding: 8, background: "var(--panel-2)",
                      borderRadius: 6, maxWidth: 480, overflowX: "auto",
                      whiteSpace: "pre-wrap", fontSize: 11,
                    }}>{JSON.stringify(r.diff, null, 2)}</pre>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function entityLinkFor(type: string, id: string): string {
  if (type === "heat") return `/heats/${id}`;
  if (type === "mtc") return `/mtcs/${id}`;
  return "#";
}
