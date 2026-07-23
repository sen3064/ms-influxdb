import "server-only";

import { getServerEnv } from "@/lib/env";
import { getInfluxDB } from "@/lib/influxdb";
import { aggregations, getMetricStatus, ranges } from "@/lib/monitoring";
import { getDataSources, getThresholds } from "@/lib/operations";

export const explorerRanges = { "15m": "-15m", ...Object.fromEntries(Object.entries(ranges).map(([key, value]) => [key, value.flux])) } as Record<string, string>;
export const intervals = { "5m": "5m", "15m": "15m", "30m": "30m", "1h": "1h" } as const;

type SourceId = string;
type MetricId = string;
type Aggregation = keyof typeof aggregations;
type Interval = keyof typeof intervals;

export type ExplorerQuery = {
 sources: SourceId[];
 metrics: MetricId[];
 aggregation: Aggregation;
 interval: Interval;
 range: string;
 start?: string;
 end?: string;
};

type QueryRow = { _time: string; _value: number; source_id: SourceId; _field: MetricId };

function selected<T extends string>(value: string | null, allowed: Record<string, unknown>, fallback: T, name: string): T[] {
 const values = (value || fallback).split(",").filter(Boolean);
 if (!values.length || values.some((item) => !(item in allowed))) throw new Error(`${name} must contain supported values`);
 return [...new Set(values)] as T[];
}

function iso(value: string | null, name: string) {
 if (!value) throw new Error(`${name} is required for custom range`);
 const date = new Date(value);
 if (Number.isNaN(date.getTime())) throw new Error(`${name} must be a valid date`);
 return date.toISOString();
}

export async function parseExplorerQuery(params: URLSearchParams): Promise<ExplorerQuery> {
const [sources, thresholds] = await Promise.all([getDataSources(), getThresholds()]);
const activeSources = Object.fromEntries(sources.filter((source) => source.active).map((source) => [source.id, true]));
const activeMetrics = Object.fromEntries(thresholds.filter((threshold) => threshold.active).map((threshold) => [threshold.metric, true]));
 const selectedSources = selected<SourceId>(params.get("sources"), activeSources, "server-01", "sources");
const selectedMetrics = selected<MetricId>(params.get("metrics"), activeMetrics, "cpu_usage", "metrics");
 const aggregation = params.get("aggregation") || "mean";
 const interval = params.get("interval") || "15m";
 const range = params.get("range") || "24h";
 if (!(aggregation in aggregations)) throw new Error("aggregation must be supported");
 if (!(interval in intervals)) throw new Error("interval must be supported");
 if (range !== "custom" && !(range in explorerRanges)) throw new Error("range must be supported");

 const query: ExplorerQuery = { sources: selectedSources, metrics: selectedMetrics, aggregation: aggregation as Aggregation, interval: interval as Interval, range };
 if (range === "custom") {
  query.start = iso(params.get("start"), "start");
  query.end = iso(params.get("end"), "end");
  if (query.start >= query.end) throw new Error("start must be before end");
 }
 return query;
}

export async function getExplorerData(input: ExplorerQuery) {
 const env = getServerEnv();
const thresholds = new Map((await getThresholds()).filter((item) => item.active).map((item) => [item.metric, item]));
 const range = input.range === "custom"
  ? `range(start: time(v: "${input.start}"), stop: time(v: "${input.end}"))`
  : `range(start: ${explorerRanges[input.range]})`;
 const sourceFilter = input.sources.map((source) => `r.source_id == "${source}"`).join(" or ");
 const metricFilter = input.metrics.map((metric) => `r._field == "${metric}"`).join(" or ");
 const base = `from(bucket: "${env.INFLUXDB_BUCKET}")
 |> ${range}
 |> filter(fn: (r) => r._measurement == "system_metrics" and (${sourceFilter}) and (${metricFilter}))`;
 const queryApi = getInfluxDB().getQueryApi(env.INFLUXDB_ORG);
 const [rawRows, trendRows] = await Promise.all([
  queryApi.collectRows<QueryRow>(`${base} |> sort(columns: ["_time"])`),
  queryApi.collectRows<QueryRow>(`${base} |> aggregateWindow(every: ${intervals[input.interval]}, fn: ${aggregations[input.aggregation]}, createEmpty: false) |> sort(columns: ["_time"])`),
 ]);

const series = input.sources.flatMap((source) => input.metrics.map((metric) => {
const threshold = thresholds.get(metric)!;
  const raw = rawRows.filter((row) => row.source_id === source && row._field === metric);
  const values = raw.map((row) => Number(row._value));
  const currentRow = raw.at(-1);
  return {
   key: `${source}:${metric}`,
   source,
   metric,
meta: threshold,
   summary: currentRow ? {
    current: Number(currentRow._value),
    timestamp: currentRow._time,
    average: values.reduce((sum, value) => sum + value, 0) / values.length,
    minimum: Math.min(...values),
    maximum: Math.max(...values),
    count: values.length,
status: getMetricStatus(Number(currentRow._value), threshold),
   } : null,
   points: trendRows.filter((row) => row.source_id === source && row._field === metric).map((row) => ({ timestamp: row._time, value: Number(row._value) })),
   records: raw.map((row) => ({ timestamp: row._time, value: Number(row._value) })).reverse(),
  };
 }));
 return { filters: input, series };
}