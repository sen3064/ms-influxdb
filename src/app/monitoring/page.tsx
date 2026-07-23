"use client";

import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type MonitoringData = {
  metric: { label: string; unit: string; warning: number; critical: number };
  summary: null | { current: number; average: number; minimum: number; maximum: number; count: number; status: string };
  trend: Array<{ timestamp: string; value: number }>;
  latest: Array<{ timestamp: string; value: number }>;
};
type Source = { id: string; active: boolean };
type Threshold = { metric: string; label: string; active: boolean };

const defaults = { source: "server-01", metric: "cpu_usage", range: "24h", aggregation: "mean" };

function formatValue(value: number, unit: string) {
  return `${value.toFixed(1)} ${unit}`;
}

export default function MonitoringPage() {
  const [filters, setFilters] = useState(defaults);
  const [data, setData] = useState<MonitoringData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
 const [sources, setSources] = useState<Source[]>([]);
const [thresholds, setThresholds] = useState<Threshold[]>([]);

 useEffect(() => {
fetch("/api/operations", { cache: "no-store" }).then((response) => response.json()).then((body) => {
setSources(body.dataSources.filter((source: Source) => source.active));
setThresholds(body.thresholds.filter((threshold: Threshold) => threshold.active));
});
 }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(`/api/monitoring?${new URLSearchParams(filters)}`, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Monitoring query failed");
        setData(body);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [filters]);

  function updateFilter(name: keyof typeof defaults, value: string) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  return (
    <>
      <section className="hero">
        <p className="eyebrow">Sprint 2</p>
        <h1>Monitoring Overview</h1>
        <p>Filtered summaries and trends queried from InfluxDB.</p>
      </section>

      <section className="panel filters" aria-label="Monitoring filters">
 <label>Source<select value={filters.source} onChange={(event) => updateFilter("source", event.target.value)}>{sources.map((source) => <option key={source.id} value={source.id}>{source.id}</option>)}</select></label>
<label>Metric<select value={filters.metric} onChange={(event) => updateFilter("metric", event.target.value)}>{thresholds.map((threshold) => <option key={threshold.metric} value={threshold.metric}>{threshold.label}</option>)}</select></label>
        <label>Range<select value={filters.range} onChange={(event) => updateFilter("range", event.target.value)}><option value="1h">Last 1 hour</option><option value="6h">Last 6 hours</option><option value="24h">Last 24 hours</option><option value="48h">Last 48 hours</option></select></label>
        <label>Aggregation<select value={filters.aggregation} onChange={(event) => updateFilter("aggregation", event.target.value)}><option value="mean">Mean</option><option value="min">Minimum</option><option value="max">Maximum</option></select></label>
      </section>

      {loading && <section className="panel state-message">Loading monitoring data…</section>}
      {error && <section className="panel error-message">{error}</section>}
      {!loading && !error && !data?.summary && <section className="panel state-message">No records found for selected filters.</section>}

      {!loading && data?.summary && (
        <>
          <section className="summary-grid" aria-label="Metric summary">
            <article><span>Current</span><strong>{formatValue(data.summary.current, data.metric.unit)}</strong></article>
            <article><span>Average</span><strong>{formatValue(data.summary.average, data.metric.unit)}</strong></article>
            <article><span>Minimum</span><strong>{formatValue(data.summary.minimum, data.metric.unit)}</strong></article>
            <article><span>Maximum</span><strong>{formatValue(data.summary.maximum, data.metric.unit)}</strong></article>
            <article><span>Records</span><strong>{data.summary.count}</strong></article>
            <article><span>Status</span><strong className={`status-${data.summary.status}`}>{data.summary.status}</strong></article>
          </section>

          <section className="panel chart-panel">
            <div className="panel-heading"><div><p className="eyebrow">Trend</p><h2>{data.metric.label}</h2></div><small>Warning ≥ {data.metric.warning}; critical ≥ {data.metric.critical}</small></div>
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={data.trend}><CartesianGrid stroke="#29405c" /><XAxis dataKey="timestamp" tickFormatter={(value) => new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} minTickGap={35} /><YAxis /><Tooltip labelFormatter={(value) => new Date(String(value)).toLocaleString()} formatter={(value) => formatValue(Number(value), data.metric.unit)} /><Line type="monotone" dataKey="value" stroke="#65d6c3" dot={false} /></LineChart>
            </ResponsiveContainer>
          </section>

          <section className="panel latest-panel">
            <div className="panel-heading"><div><p className="eyebrow">Raw data</p><h2>Latest 10 Records</h2></div></div>
            <div className="table-scroll"><table><thead><tr><th>Timestamp</th><th>Value</th></tr></thead><tbody>{data.latest.map((row) => <tr key={row.timestamp}><td>{new Date(row.timestamp).toLocaleString()}</td><td>{formatValue(row.value, data.metric.unit)}</td></tr>)}</tbody></table></div>
          </section>
        </>
      )}
    </>
  );
}