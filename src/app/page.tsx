import { getInfluxStatus } from "@/lib/influxdb";

export const dynamic = "force-dynamic";

function StatusBadge({ ok }: Readonly<{ ok: boolean }>) {
  return <span className={`badge ${ok ? "badge-ok" : "badge-error"}`}>{ok ? "Connected" : "Unavailable"}</span>;
}

export default async function ProjectStatusPage() {
  const status = await getInfluxStatus();

  return (
    <>
      <section className="hero">
        <p className="eyebrow">Sprint 0</p>
        <h1>Project Status</h1>
        <p>Native InfluxDB connection and application foundation.</p>
      </section>

      <section className="panel" aria-labelledby="connection-heading">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Infrastructure</p>
            <h2 id="connection-heading">InfluxDB Connection</h2>
          </div>
          <StatusBadge ok={status.ok} />
        </div>

        <dl className="status-grid">
          <div>
            <dt>Version</dt>
            <dd>{status.version ?? "—"}</dd>
          </div>
          <div>
            <dt>Organization</dt>
            <dd>{status.organization}</dd>
          </div>
          <div>
            <dt>Bucket</dt>
            <dd>{status.bucket}</dd>
          </div>
          <div>
            <dt>Retention</dt>
            <dd>{status.retentionDays ? `${status.retentionDays} days` : "—"}</dd>
          </div>
        </dl>

        {!status.ok && <p className="error-message">{status.error}</p>}
      </section>
    </>
  );
}