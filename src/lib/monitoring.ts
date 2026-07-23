import "server-only";

import { getServerEnv } from "@/lib/env";
import { getInfluxDB } from "@/lib/influxdb";
import { sources } from "@/lib/ingestion";

export const metrics = {
  cpu_usage: { label: "CPU Usage", unit: "%", warning: 70, critical: 85 },
  memory_usage: { label: "Memory Usage", unit: "%", warning: 75, critical: 90 },
  disk_usage: { label: "Disk Usage", unit: "%", warning: 80, critical: 90 },
  temperature: { label: "Temperature", unit: "°C", warning: 70, critical: 85 },
} as const;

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
  source: keyof typeof sources;
  metric: keyof typeof metrics;
  range: keyof typeof ranges;
  aggregation: keyof typeof aggregations;
};

type QueryRow = { _time: string; _value: number };

function rowsFor(query: string): Promise<QueryRow[]> {
  return getInfluxDB().getQueryApi(getServerEnv().INFLUXDB_ORG).collectRows<QueryRow>(query);
}

export function parseMonitoringQuery(params: URLSearchParams): MonitoringQuery {
  const source = params.get("source") ?? "server-01";
  const metric = params.get("metric") ?? "cpu_usage";
  const range = params.get("range") ?? "24h";
  const aggregation = params.get("aggregation") ?? "mean";

  if (!(source in sources)) throw new Error("source must be an existing source");
  if (!(metric in metrics)) throw new Error("metric must be supported");
  if (!(range in ranges)) throw new Error("range must be supported");
  if (!(aggregation in aggregations)) throw new Error("aggregation must be supported");

  return {
    source: source as MonitoringQuery["source"],
    metric: metric as MonitoringQuery["metric"],
    range: range as MonitoringQuery["range"],
    aggregation: aggregation as MonitoringQuery["aggregation"],
  };
}

export function getMetricStatus(value: number, metric: MonitoringQuery["metric"]) {
  const threshold = metrics[metric];
  if (value >= threshold.critical) return "critical";
  if (value >= threshold.warning) return "warning";
  return "normal";
}

export async function getMonitoringData(input: MonitoringQuery) {
  const env = getServerEnv();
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
 status: getMetricStatus(current, input.metric),
      };

  return {
    filters: input,
    metric: metrics[input.metric],
    summary,
    trend: trendRows.map((row) => ({ timestamp: row._time, value: Number(row._value) })),
    latest: rawRows.slice(-10).reverse().map((row) => ({ timestamp: row._time, value: Number(row._value) })),
  };
}