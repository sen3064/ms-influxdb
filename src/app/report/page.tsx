"use client";

import { FormEvent, useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Series = {
 key: string;
 source: string;
 metric: string;
 meta: { label: string; unit: string };
 summary: null | { current: number; timestamp: string; average: number; minimum: number; maximum: number; count: number; status: string };
 points: Array<{ timestamp: string; value: number }>;
 records: Array<{ timestamp: string; value: number }>;
};

type ReportData = { filters: { range: string; interval: string; aggregation: string }; series: Series[] };

function formatValue(value: number, unit: string) {
 return `${value.toFixed(1)} ${unit}`;
}

export default function ReportPage() {
 const [sources, setSources] = useState<string[]>([]);
 const [metrics, setMetrics] = useState<Array<{ value: string; label: string }>>([]);
 const [draft, setDraft] = useState({ source: "server-01", metric: "cpu_usage", range: "24h", interval: "15m", aggregation: "mean" });
 const [filters, setFilters] = useState(draft);
 const [data, setData] = useState<ReportData | null>(null);
 const [error, setError] = useState("");
 const [loading, setLoading] = useState(true);
 const [generatedAt, setGeneratedAt] = useState(() => new Date().toLocaleString());

 useEffect(() => {
  fetch("/api/operations", { cache: "no-store" })
   .then(async (response) => {
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Report options failed");
    setSources(body.dataSources.filter((item: { active: boolean }) => item.active).map((item: { id: string }) => item.id));
    setMetrics(body.thresholds.filter((item: { active: boolean }) => item.active).map((item: { metric: string; label: string }) => ({ value: item.metric, label: item.label })));
   })
   .catch((requestError) => setError(requestError.message));
 }, []);

 useEffect(() => {
  const params = new URLSearchParams({ sources: filters.source, metrics: filters.metric, range: filters.range, interval: filters.interval, aggregation: filters.aggregation });
  const controller = new AbortController();
  setLoading(true);
  setError("");
  fetch(`/api/explorer?${params}`, { signal: controller.signal })
   .then(async (response) => {
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Report query failed");
    setData(body);
   })
   .catch((requestError) => { if (requestError.name !== "AbortError") setError(requestError.message); })
   .finally(() => setLoading(false));
  return () => controller.abort();
 }, [filters]);

 const series = data?.series[0];
 function apply(event: FormEvent) {
  event.preventDefault();
  setGeneratedAt(new Date().toLocaleString());
  setFilters({ ...draft });
 }

 return <>
  <section className="hero report-hero"><p className="eyebrow">Sprint 5</p><h1>Time-Series Report</h1><p>Printable summary, trend, and raw detail from one validated InfluxDB query.</p></section>
  <form className="panel report-filters no-print" onSubmit={apply}>
   <label>Source<select value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })}>{sources.map((source) => <option key={source}>{source}</option>)}</select></label>
   <label>Metric<select value={draft.metric} onChange={(event) => setDraft({ ...draft, metric: event.target.value })}>{metrics.map((metric) => <option key={metric.value} value={metric.value}>{metric.label}</option>)}</select></label>
   <label>Range<select value={draft.range} onChange={(event) => setDraft({ ...draft, range: event.target.value })}><option value="15m">Last 15 minutes</option><option value="1h">Last 1 hour</option><option value="6h">Last 6 hours</option><option value="24h">Last 24 hours</option><option value="48h">Last 48 hours</option></select></label>
   <label>Interval<select value={draft.interval} onChange={(event) => setDraft({ ...draft, interval: event.target.value })}><option value="5m">5 minutes</option><option value="15m">15 minutes</option><option value="30m">30 minutes</option><option value="1h">1 hour</option></select></label>
   <label>Aggregation<select value={draft.aggregation} onChange={(event) => setDraft({ ...draft, aggregation: event.target.value })}><option value="mean">Mean</option><option value="min">Minimum</option><option value="max">Maximum</option></select></label>
   <button type="submit" disabled={loading || !sources.length || !metrics.length}>Generate report</button>
   <button type="button" className="secondary-button" disabled={loading || !series?.summary} onClick={() => window.print()}>Print report</button>
  </form>

  {loading && <section className="panel state-message">Generating report…</section>}
  {error && <section className="panel error-message">{error}</section>}
  {!loading && !error && series && !series.summary && <section className="panel state-message">No records found for selected report filters.</section>}

  {!loading && !error && series?.summary && <article className="report-document">
   <header className="report-heading"><div><p className="eyebrow">MS Monitoring</p><h2>{series.meta.label} Report</h2></div><dl><div><dt>Source</dt><dd>{series.source}</dd></div><div><dt>Generated</dt><dd>{generatedAt}</dd></div><div><dt>Query</dt><dd>{filters.range} · {filters.aggregation} / {filters.interval}</dd></div></dl></header>
   <section className="report-summary">
    <div><span>Current</span><strong>{formatValue(series.summary.current, series.meta.unit)}</strong></div>
    <div><span>Average</span><strong>{formatValue(series.summary.average, series.meta.unit)}</strong></div>
    <div><span>Minimum</span><strong>{formatValue(series.summary.minimum, series.meta.unit)}</strong></div>
    <div><span>Maximum</span><strong>{formatValue(series.summary.maximum, series.meta.unit)}</strong></div>
    <div><span>Records</span><strong>{series.summary.count}</strong></div>
    <div><span>Status</span><strong className={`status-${series.summary.status}`}>{series.summary.status}</strong></div>
   </section>
   <section className="report-section"><h2>Aggregated Trend</h2><div className="report-chart"><ResponsiveContainer width="100%" height={300}><LineChart data={series.points}><CartesianGrid stroke="#cbd5e1" /><XAxis dataKey="timestamp" tickFormatter={(value) => new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} minTickGap={35} /><YAxis /><Tooltip labelFormatter={(value) => new Date(String(value)).toLocaleString()} formatter={(value) => formatValue(Number(value), series.meta.unit)} /><Line type="monotone" dataKey="value" name={series.meta.label} stroke="#147d73" dot={false} /></LineChart></ResponsiveContainer></div></section>
   <section className="report-section"><h2>Raw Detail</h2><div className="table-scroll"><table><thead><tr><th>Timestamp</th><th>Value</th></tr></thead><tbody>{series.records.map((record) => <tr key={record.timestamp}><td>{new Date(record.timestamp).toLocaleString()}</td><td>{formatValue(record.value, series.meta.unit)}</td></tr>)}</tbody></table></div></section>
  </article>}
 </>;
}