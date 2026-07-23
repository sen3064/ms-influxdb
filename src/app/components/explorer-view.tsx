"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const colors = ["#65d6c3", "#ffd166", "#ff8c8c", "#7aa2ff", "#d99cff", "#8bd17c"];

type Series = {
 key: string;
 source: string;
 metric: string;
 meta: { label: string; unit: string; warning: number; critical: number };
 summary: null | { current: number; timestamp: string; average: number; minimum: number; maximum: number; count: number; status: string };
 points: Array<{ timestamp: string; value: number }>;
 records: Array<{ timestamp: string; value: number }>;
};
type ExplorerData = { series: Series[] };
type Filters = { sources: string[]; metrics: string[]; range: string; start: string; end: string; interval: string; aggregation: string };

function localDateTime(date: Date) {
 const offset = date.getTimezoneOffset() * 60_000;
 return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function initialFilters(mode: "explorer" | "historical" | "detail", source?: string, metric?: string): Filters {
 const end = new Date();
 const start = new Date(end.getTime() - 24 * 60 * 60 * 1000);
 return {
  sources: source ? [source] : mode === "historical" ? ["server-01", "server-02"] : ["server-01"],
  metrics: metric ? [metric] : mode === "explorer" ? ["cpu_usage", "memory_usage"] : ["cpu_usage"],
  range: "24h", start: localDateTime(start), end: localDateTime(end), interval: "15m", aggregation: "mean",
 };
}

function formatValue(value: number, unit: string) {
 return `${value.toFixed(1)} ${unit}`;
}

export default function ExplorerView({ mode, source, metric }: { mode: "explorer" | "historical" | "detail"; source?: string; metric?: string }) {
 const fixed = Boolean(source && metric);
 const [draft, setDraft] = useState(() => initialFilters(mode, source, metric));
 const [filters, setFilters] = useState(draft);
 const [data, setData] = useState<ExplorerData | null>(null);
 const [error, setError] = useState("");
 const [loading, setLoading] = useState(true);
 const [sourceOptions, setSourceOptions] = useState<string[]>([]);
const [metricOptions, setMetricOptions] = useState<Array<{ value: string; label: string }>>([]);

 useEffect(() => {
fetch("/api/operations", { cache: "no-store" }).then((response) => response.json()).then((body) => {
setSourceOptions(body.dataSources.filter((item: { active: boolean }) => item.active).map((item: { id: string }) => item.id));
setMetricOptions(body.thresholds.filter((item: { active: boolean }) => item.active).map((item: { metric: string; label: string }) => ({ value: item.metric, label: item.label })));
});
 }, []);

 useEffect(() => {
  const params = new URLSearchParams({ sources: filters.sources.join(","), metrics: filters.metrics.join(","), range: filters.range, interval: filters.interval, aggregation: filters.aggregation });
  if (filters.range === "custom") {
   params.set("start", new Date(filters.start).toISOString());
   params.set("end", new Date(filters.end).toISOString());
  }
  const controller = new AbortController();
  setLoading(true);
  setError("");
  fetch(`/api/explorer?${params}`, { signal: controller.signal })
   .then(async (response) => {
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Explorer query failed");
    setData(body);
   })
   .catch((requestError) => { if (requestError.name !== "AbortError") setError(requestError.message); })
   .finally(() => setLoading(false));
  return () => controller.abort();
 }, [filters]);

 const chartData = useMemo(() => {
  const rows = new Map<string, Record<string, string | number>>();
  for (const series of data?.series || []) for (const point of series.points) {
   const row = rows.get(point.timestamp) || { timestamp: point.timestamp };
   row[series.key] = point.value;
   rows.set(point.timestamp, row);
  }
  return [...rows.values()].sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));
 }, [data]);

 function toggle(group: "sources" | "metrics", value: string) {
  setDraft((current) => {
   const exists = current[group].includes(value);
   if (exists && current[group].length === 1) return current;
   return { ...current, [group]: exists ? current[group].filter((item) => item !== value) : [...current[group], value] };
  });
 }

 function apply(event: FormEvent) {
  event.preventDefault();
  setFilters({ ...draft });
 }

 const title = mode === "detail" ? "Metric Detail" : mode === "historical" ? "Historical Data" : "Time-Series Explorer";
 const description = mode === "detail" ? "Current reading and historical statistics for selected source and metric." : mode === "historical" ? "Compare source history with one shared query and interval." : "Compare multiple sources and metrics over preset or custom ranges.";

 return <>
  <section className="hero"><p className="eyebrow">Sprint 3</p><h1>{title}</h1><p>{description}</p></section>
  <form className="panel explorer-filters" onSubmit={apply}>
   {!fixed && <fieldset><legend>Sources</legend>{sourceOptions.map((item) => <label key={item}><input type="checkbox" checked={draft.sources.includes(item)} onChange={() => toggle("sources", item)} />{item}</label>)}</fieldset>}
   {!fixed && <fieldset><legend>Metrics</legend>{metricOptions.map((item) => <label key={item.value}><input type="checkbox" checked={draft.metrics.includes(item.value)} onChange={() => toggle("metrics", item.value)} />{item.label}</label>)}</fieldset>}
   <label>Range<select value={draft.range} onChange={(event) => setDraft({ ...draft, range: event.target.value })}><option value="15m">Last 15 minutes</option><option value="1h">Last 1 hour</option><option value="6h">Last 6 hours</option><option value="24h">Last 24 hours</option><option value="48h">Last 48 hours</option><option value="custom">Custom</option></select></label>
   <label>Interval<select value={draft.interval} onChange={(event) => setDraft({ ...draft, interval: event.target.value })}><option value="5m">5 minutes</option><option value="15m">15 minutes</option><option value="30m">30 minutes</option><option value="1h">1 hour</option></select></label>
   <label>Aggregation<select value={draft.aggregation} onChange={(event) => setDraft({ ...draft, aggregation: event.target.value })}><option value="mean">Mean</option><option value="min">Minimum</option><option value="max">Maximum</option></select></label>
   {draft.range === "custom" && <><label>Start<input type="datetime-local" value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} /></label><label>End<input type="datetime-local" value={draft.end} onChange={(event) => setDraft({ ...draft, end: event.target.value })} /></label></>}
   <button type="submit" disabled={loading}>Apply filters</button>
  </form>

  {loading && <section className="panel state-message">Loading time-series data…</section>}
  {error && <section className="panel error-message">{error}</section>}
  {!loading && !error && data && data.series.every((item) => !item.summary) && <section className="panel state-message">No records found for selected filters.</section>}

  {!loading && !error && data && data.series.some((item) => item.summary) && <>
   <section className="series-summary">{data.series.map((item) => item.summary && <article className="panel" key={item.key}>
    <div className="panel-heading"><div><p className="eyebrow">{item.source}</p><h2>{item.meta.label}</h2></div><strong className={`status-${item.summary.status}`}>{item.summary.status}</strong></div>
    <strong className="current-reading">{formatValue(item.summary.current, item.meta.unit)}</strong>
    <small>{new Date(item.summary.timestamp).toLocaleString()}</small>
    <dl className="metric-stats"><div><dt>Minimum</dt><dd>{formatValue(item.summary.minimum, item.meta.unit)}</dd></div><div><dt>Average</dt><dd>{formatValue(item.summary.average, item.meta.unit)}</dd></div><div><dt>Maximum</dt><dd>{formatValue(item.summary.maximum, item.meta.unit)}</dd></div><div><dt>Count</dt><dd>{item.summary.count}</dd></div></dl>
    {!fixed && <Link className="detail-link" href={`/detail/${item.source}/${item.metric}`}>Open metric detail →</Link>}
   </article>)}</section>
   <section className="panel chart-panel"><div className="panel-heading"><div><p className="eyebrow">Comparison</p><h2>Filtered Trend</h2></div><small>{filters.aggregation} every {filters.interval}</small></div>
    <ResponsiveContainer width="100%" height={360}><LineChart data={chartData}><CartesianGrid stroke="#29405c" /><XAxis dataKey="timestamp" tickFormatter={(value) => new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} minTickGap={35} /><YAxis /><Tooltip labelFormatter={(value) => new Date(String(value)).toLocaleString()} /><Legend />{data.series.map((item, index) => <Line key={item.key} type="monotone" dataKey={item.key} name={`${item.source} · ${item.meta.label}`} stroke={colors[index % colors.length]} dot={false} connectNulls />)}</LineChart></ResponsiveContainer>
   </section>
   <section className="panel latest-panel"><div className="panel-heading"><div><p className="eyebrow">Same filters</p><h2>Chart Data Table</h2></div></div><div className="table-scroll"><table><thead><tr><th>Timestamp</th>{data.series.map((item) => <th key={item.key}>{item.source}<br />{item.meta.label}</th>)}</tr></thead><tbody>{chartData.slice().reverse().map((row) => <tr key={String(row.timestamp)}><td>{new Date(String(row.timestamp)).toLocaleString()}</td>{data.series.map((item) => <td key={item.key}>{typeof row[item.key] === "number" ? formatValue(Number(row[item.key]), item.meta.unit) : "—"}</td>)}</tr>)}</tbody></table></div></section>
  </>}
 </>;
}