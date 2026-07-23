import "server-only";

import { Point } from "@influxdata/influxdb-client";
import { defaultMetrics, defaultSources } from "@/lib/catalog";
import { getServerEnv } from "@/lib/env";
import { getInfluxDB } from "@/lib/influxdb";

export type DataSource = {
  id: string;
  hostname: string;
  environment: string;
  region: string;
  active: boolean;
  updatedAt: string | null;
};

export type Threshold = {
  metric: string;
  label: string;
  unit: string;
  warning: number;
  critical: number;
  active: boolean;
  updatedAt: string | null;
};

export type IngestionRun = {
  timestamp: string;
  runId: string;
  processed: number;
  accepted: number;
  rejected: number;
  method: string;
  status: string;
  source: string;
  error: string;
};

type SourceRow = { _time: string; source_id: string; hostname: string; environment: string; region: string; active: boolean };
type ThresholdRow = { _time: string; metric: string; label: string; unit: string; warning: number; critical: number; active: boolean };
type RunRow = { _time: string; run_id: string; processed: number; accepted: number; rejected: number; method: string; status: string; source_id?: string; error?: string };

function queryRows<T>(query: string) {
  return getInfluxDB().getQueryApi(getServerEnv().INFLUXDB_ORG).collectRows<T>(query);
}

function measurementRows(measurement: string, group: string) {
  const bucket = getServerEnv().INFLUXDB_BUCKET;
  return `from(bucket: "${bucket}")
    |> range(start: -30d)
    |> filter(fn: (r) => r._measurement == "${measurement}")
    |> pivot(rowKey: ["_time"], columnKey: ["_field"], valueColumn: "_value")
    |> group(columns: ["${group}"])
    |> sort(columns: ["_time"], desc: true)
    |> limit(n: 1)
    |> group()`;
}

export async function getDataSources(): Promise<DataSource[]> {
  const rows = await queryRows<SourceRow>(measurementRows("data_sources", "source_id"));
  const stored = new Map(rows.map((row) => [row.source_id, row]));
 const defaults = Object.entries(defaultSources).map(([id, source]) => {
    const row = stored.get(id);
    stored.delete(id);
    return row
      ? { id, hostname: row.hostname, environment: row.environment, region: row.region, active: Boolean(row.active), updatedAt: row._time }
      : { id, ...source, active: true, updatedAt: null };
  });
  return [...defaults, ...[...stored.values()].map((row) => ({
    id: row.source_id,
    hostname: row.hostname,
    environment: row.environment,
    region: row.region,
    active: Boolean(row.active),
    updatedAt: row._time,
  }))].sort((a, b) => a.id.localeCompare(b.id));
}

export async function getThresholds(): Promise<Threshold[]> {
  const rows = await queryRows<ThresholdRow>(measurementRows("metric_thresholds", "metric"));
  const stored = new Map(rows.map((row) => [row.metric, row]));
 const defaults = Object.entries(defaultMetrics).map(([metric, config]) => {
    const row = stored.get(metric);
    stored.delete(metric);
    return row
      ? { metric, label: row.label, unit: row.unit, warning: Number(row.warning), critical: Number(row.critical), active: Boolean(row.active), updatedAt: row._time }
      : { metric, ...config, active: true, updatedAt: null };
  });
  return [...defaults, ...[...stored.values()].map((row) => ({
    metric: row.metric,
    label: row.label,
    unit: row.unit,
    warning: Number(row.warning),
    critical: Number(row.critical),
    active: Boolean(row.active),
    updatedAt: row._time,
  }))].sort((a, b) => a.metric.localeCompare(b.metric));
}

export async function getIngestionRuns(): Promise<IngestionRun[]> {
  const bucket = getServerEnv().INFLUXDB_BUCKET;
  const rows = await queryRows<RunRow>(`from(bucket: "${bucket}")
    |> range(start: -30d)
    |> filter(fn: (r) => r._measurement == "ingestion_runs")
    |> pivot(rowKey: ["_time"], columnKey: ["_field"], valueColumn: "_value")
    |> group()
    |> sort(columns: ["_time"], desc: true)
    |> limit(n: 20)`);
  return rows.map((row) => ({
    timestamp: row._time,
    runId: row.run_id,
    processed: Number(row.processed),
    accepted: Number(row.accepted),
    rejected: Number(row.rejected),
    method: row.method,
    status: row.status,
    source: row.source_id || "all sources",
    error: row.error || "",
  }));
}

function text(value: unknown, name: string) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${name} is required`);
  return value.trim();
}

export async function saveDataSource(value: unknown) {
  if (!value || typeof value !== "object") throw new Error("Request body is required");
  const input = value as Record<string, unknown>;
  const source: DataSource = {
    id: text(input.id, "id"),
    hostname: text(input.hostname, "hostname"),
    environment: text(input.environment, "environment"),
    region: text(input.region, "region"),
    active: typeof input.active === "boolean" ? input.active : true,
    updatedAt: null,
  };
  if (!/^[a-z0-9-]+$/.test(source.id)) throw new Error("id may only contain lowercase letters, numbers, and hyphens");
  const point = new Point("data_sources").tag("source_id", source.id)
    .stringField("hostname", source.hostname).stringField("environment", source.environment)
    .stringField("region", source.region).booleanField("active", source.active).timestamp(new Date());
  const env = getServerEnv();
  const write = getInfluxDB().getWriteApi(env.INFLUXDB_ORG, env.INFLUXDB_BUCKET, "ns");
  write.writePoint(point);
  await write.close();
  return source;
}

export async function saveThreshold(value: unknown) {
  if (!value || typeof value !== "object") throw new Error("Request body is required");
  const input = value as Record<string, unknown>;
  const warning = Number(input.warning);
  const critical = Number(input.critical);
  if (!Number.isFinite(warning) || !Number.isFinite(critical)) throw new Error("warning and critical must be finite numbers");
  if (warning >= critical) throw new Error("warning must be lower than critical");
  const threshold: Threshold = {
    metric: text(input.metric, "metric"), label: text(input.label, "label"), unit: text(input.unit, "unit"),
    warning, critical, active: typeof input.active === "boolean" ? input.active : true, updatedAt: null,
  };
  if (!/^[a-z0-9_]+$/.test(threshold.metric)) throw new Error("metric may only contain lowercase letters, numbers, and underscores");
  const point = new Point("metric_thresholds").tag("metric", threshold.metric)
    .stringField("label", threshold.label).stringField("unit", threshold.unit)
    .floatField("warning", warning).floatField("critical", critical)
    .booleanField("active", threshold.active).timestamp(new Date());
  const env = getServerEnv();
  const write = getInfluxDB().getWriteApi(env.INFLUXDB_ORG, env.INFLUXDB_BUCKET, "ns");
  write.writePoint(point);
  await write.close();
  return threshold;
}

export async function getOperationsData() {
  const [dataSources, thresholds, ingestionRuns] = await Promise.all([getDataSources(), getThresholds(), getIngestionRuns()]);
  return { dataSources, thresholds, ingestionRuns };
}