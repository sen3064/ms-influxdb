"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type Source = { id: string; hostname: string; environment: string; region: string; active: boolean; updatedAt: string | null };
type Threshold = { metric: string; label: string; unit: string; warning: number; critical: number; active: boolean; updatedAt: string | null };
type Run = { timestamp: string; runId: string; processed: number; accepted: number; rejected: number; method: string; status: string; source: string; error: string };
type Data = { dataSources: Source[]; thresholds: Threshold[]; ingestionRuns: Run[] };

export default function OperationsPage() {
  const [data, setData] = useState<Data | null>(null);
  const [search, setSearch] = useState("");
  const [editingSource, setEditingSource] = useState<Source | null>(null);
  const [editingThreshold, setEditingThreshold] = useState<Threshold | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/operations", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Operations query failed");
      setData(body);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Operations query failed");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filteredSources = useMemo(() => data?.dataSources.filter((source) =>
    Object.values(source).join(" ").toLowerCase().includes(search.toLowerCase())) || [], [data, search]);

  async function save(payload: Record<string, unknown>) {
    setError("");
    const response = await fetch("/api/operations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const body = await response.json();
    if (!response.ok) { setError(body.error || "Save failed"); return false; }
    await load(); return true;
  }

  async function submitSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (await save({ entity: "source", id: form.get("id"), hostname: form.get("hostname"), environment: form.get("environment"), region: form.get("region"), active: editingSource?.active ?? true })) setEditingSource(null);
  }

  async function submitThreshold(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (await save({ entity: "threshold", metric: form.get("metric"), label: form.get("label"), unit: form.get("unit"), warning: Number(form.get("warning")), critical: Number(form.get("critical")), active: editingThreshold?.active ?? true })) setEditingThreshold(null);
  }

  return <>
    <section className="hero"><p className="eyebrow">Sprint 4</p><h1>Operations</h1><p>Manage sources and thresholds. Inspect real ingestion runs.</p></section>
    {error && <section className="panel error-message" role="alert">{error}</section>}
    {loading && <section className="panel state-message">Loading operations data…</section>}
    {data && <>
      <section className="panel operations-section">
        <div className="panel-heading"><div><p className="eyebrow">Management</p><h2>Data Sources</h2></div><input aria-label="Search sources" placeholder="Search sources…" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
 <form className="compact-form" key={editingSource ? editingSource.id : "new-source"} onSubmit={submitSource}>
 <input name="id" placeholder="e.g. server-04" required defaultValue={editingSource ? editingSource.id : ""} readOnly={Boolean(editingSource)} />
 <input name="hostname" placeholder="e.g. prod-01" required defaultValue={editingSource ? editingSource.hostname : ""} />
 <input name="environment" placeholder="e.g. production" required defaultValue={editingSource ? editingSource.environment : ""} />
 <input name="region" placeholder="e.g. singapore" required defaultValue={editingSource ? editingSource.region : ""} />
          <button type="submit">{editingSource ? "Save source" : "Add source"}</button>
          {editingSource && <button type="button" className="secondary-button" onClick={() => setEditingSource(null)}>Cancel</button>}
        </form>
        <div className="table-scroll"><table><thead><tr><th>ID</th><th>Hostname</th><th>Environment</th><th>Region</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {filteredSources.map((source) => <tr key={source.id}><td>{source.id}</td><td>{source.hostname}</td><td>{source.environment}</td><td>{source.region}</td><td className={source.active ? "status-normal" : "status-critical"}>{source.active ? "active" : "inactive"}</td><td className="table-actions"><button onClick={() => setEditingSource(source)}>Edit</button><button onClick={() => void save({ entity: "source", ...source, active: !source.active })}>{source.active ? "Deactivate" : "Activate"}</button></td></tr>)}
        </tbody></table></div>
        {!filteredSources.length && <p className="state-message">No matching sources.</p>}
      </section>

      <section className="panel operations-section">
        <div className="panel-heading"><div><p className="eyebrow">Rules</p><h2>Threshold Configuration</h2></div></div>
 <form className="compact-form" key={editingThreshold ? editingThreshold.metric : "new-threshold"} onSubmit={submitThreshold}>
 <input name="metric" placeholder="e.g. gpu_usage" required defaultValue={editingThreshold ? editingThreshold.metric : ""} readOnly={Boolean(editingThreshold)} />
 <input name="label" placeholder="e.g. GPU Usage" required defaultValue={editingThreshold ? editingThreshold.label : ""} />
 <input name="unit" placeholder="e.g. %" required defaultValue={editingThreshold ? editingThreshold.unit : ""} />
 <input name="warning" type="number" step="any" placeholder="e.g. 70" required defaultValue={editingThreshold ? editingThreshold.warning : ""} />
 <input name="critical" type="number" step="any" placeholder="e.g. 85" required defaultValue={editingThreshold ? editingThreshold.critical : ""} />
          <button type="submit">{editingThreshold ? "Save threshold" : "Add threshold"}</button>
          {editingThreshold && <button type="button" className="secondary-button" onClick={() => setEditingThreshold(null)}>Cancel</button>}
        </form>
        <div className="table-scroll"><table><thead><tr><th>Metric</th><th>Warning</th><th>Critical</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {data.thresholds.map((threshold) => <tr key={threshold.metric}><td>{threshold.label} <small>({threshold.unit})</small></td><td>{threshold.warning}</td><td>{threshold.critical}</td><td className={threshold.active ? "status-normal" : "status-critical"}>{threshold.active ? "active" : "inactive"}</td><td className="table-actions"><button onClick={() => setEditingThreshold(threshold)}>Edit</button><button onClick={() => void save({ entity: "threshold", ...threshold, active: !threshold.active })}>{threshold.active ? "Deactivate" : "Activate"}</button></td></tr>)}
        </tbody></table></div>
      </section>

      <section className="panel operations-section">
        <div className="panel-heading"><div><p className="eyebrow">Audit</p><h2>Ingestion Monitor</h2></div><button onClick={() => void load()}>Refresh</button></div>
        {data.ingestionRuns.length ? <div className="table-scroll"><table><thead><tr><th>Timestamp</th><th>Status</th><th>Processed</th><th>Accepted</th><th>Errors</th><th>Source / Method</th><th>Run</th></tr></thead><tbody>
          {data.ingestionRuns.map((run) => <tr key={`${run.timestamp}-${run.runId}`}><td>{new Date(run.timestamp).toLocaleString()}</td><td className={run.status === "success" ? "status-normal" : "status-warning"}>{run.status}</td><td>{run.processed}</td><td>{run.accepted}</td><td title={run.error}>{run.rejected}{run.error ? " ⚠" : ""}</td><td>{run.source} / {run.method}</td><td><code>{run.runId.slice(0, 8)}</code></td></tr>)}
        </tbody></table></div> : <p className="state-message">No ingestion runs found.</p>}
      </section>
    </>}
  </>;
}