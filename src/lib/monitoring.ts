import "server-only";

import { getServerEnv } from "@/lib/env";
import { getInfluxDB } from "@/lib/influxdb";
import { getDataSources, getThresholds, type Threshold } from "@/lib/operations";

export const ranges = {
  "1h": { flux: "-1h", window: "5m" },
  "6h": { flux: "-6h", window: "10m" },
  "24h": { flux: "-24h", window: "30m" },
  "48h": { flux: "-48h", window: "1h" },
} as const;

export const aggregations = {
  mean: "mean",
  min: "min",
  max: "max",
} as const;

export type MonitoringQuery = {
 source: string;
metric: string;
  range: keyof typeof ranges;
  aggregation: keyof typeof aggregations;
};

type QueryRow = { _time: string; _value: number };

function rowsFor(query: string): Promise<QueryRow[]> {
  return getInfluxDB().getQueryApi(getServerEnv().INFLUXDB_ORG).collectRows<QueryRow>(query);
}

export async function parseMonitoringQuery(params: URLSearchParams): Promise<MonitoringQuery> {
  const source = params.get("source") ?? "server-01";
  const metric = params.get("metric") ?? "cpu_usage";
  const range = params.get("range") ?? "24h";
  const aggregation = params.get("aggregation") ?? "mean";

const [activeSources, activeThresholds] = await Promise.all([getDataSources(), getThresholds()]);
 if (!activeSources.some((item) => item.active && item.id === source)) throw new Error("source must be an active source");
if (!activeThresholds.some((item) => item.active && item.metric === metric)) throw new Error("metric must be active");
  if (!(range in ranges)) throw new Error("range must be supported");
  if (!(aggregation in aggregations)) throw new Error("aggregation must be supported");

  return {
    source: source as MonitoringQuery["source"],
    metric: metric as MonitoringQuery["metric"],
    range: range as MonitoringQuery["range"],
    aggregation: aggregation as MonitoringQuery["aggregation"],
  };
}

export function getMetricStatus(value: number, threshold: Threshold) {
  if (value >= threshold.critical) return "critical";
  if (value >= threshold.warning) return "warning";
  return "normal";
}

export async function getMonitoringData(input: MonitoringQuery) {
  const env = getServerEnv();
const threshold = (await getThresholds()).find((item) => item.active && item.metric === input.metric);
if (!threshold) throw new Error("metric must be active");
  const range = ranges[input.range];
  const filter = `from(bucket: "${env.INFLUXDB_BUCKET}")
    |> range(start: ${range.flux})
    |> filter(fn: (r) => r._measurement == "system_metrics" and r.source_id == "${input.source}" and r._field == "${input.metric}")`;

  const [rawRows, trendRows] = await Promise.all([
    rowsFor(`${filter} |> sort(columns: ["_time"])`),
    rowsFor(`${filter}
      |> aggregateWindow(every: ${range.window}, fn: ${aggregations[input.aggregation]}, createEmpty: false)
      |> sort(columns: ["_time"])`),
  ]);

  const values = rawRows.map((row) => Number(row._value));
  const current = values.at(-1) ?? null;
  const summary = current === null
    ? null
    : {
        current,
        average: values.reduce((total, value) => total + value, 0) / values.length,
        minimum: Math.min(...values),
        maximum: Math.max(...values),
        count: values.length,
status: getMetricStatus(current, threshold),
      };

  return {
    filters: input,
metric: threshold,
    summary,
    trend: trendRows.map((row) => ({ timestamp: row._time, value: Number(row._value) })),
    latest: rawRows.slice(-10).reverse().map((row) => ({ timestamp: row._time, value: Number(row._value) })),
  };
}