import "server-only";

import { Point } from "@influxdata/influxdb-client";
import { getServerEnv } from "@/lib/env";
import { getInfluxDB } from "@/lib/influxdb";
import { getDataSources, getThresholds, type DataSource } from "@/lib/operations";

type SourceId = string;

export type MetricInput = {
  sourceId: SourceId;
  timestamp: string;
metrics: Record<string, number>;
};

export type IngestionResult = {
  runId: string;
  processed: number;
  accepted: number;
  rejected: number;
};

export function validateMetricInput(value: unknown, activeSourceIds: Set<string>, activeMetricIds: Set<string>): MetricInput {
  if (!value || typeof value !== "object") {
    throw new Error("Request body is required");
  }

  const input = value as Record<string, unknown>;
 if (typeof input.sourceId!== "string" ||!activeSourceIds.has(input.sourceId)) {
 throw new Error("sourceId must be an active source");
  }
  if (typeof input.timestamp !== "string" || !input.timestamp.trim()) {
    throw new Error("timestamp is required");
  }

  const timestamp = new Date(input.timestamp);
  if (Number.isNaN(timestamp.getTime())) {
    throw new Error("timestamp must be a valid date");
  }

if (!input.metrics || typeof input.metrics !== "object") throw new Error("metrics is required");
const metrics = input.metrics as Record<string, unknown>;
for (const metric of activeMetricIds) {
if (typeof metrics[metric] !== "number" || !Number.isFinite(metrics[metric])) throw new Error(`${metric} must be a finite number`);
}
if (Object.keys(metrics).some((metric) => !activeMetricIds.has(metric))) throw new Error("metrics contains unsupported or inactive metric");

  return {
    sourceId: input.sourceId as SourceId,
    timestamp: timestamp.toISOString(),
metrics: Object.fromEntries(Object.entries(metrics).map(([metric, number]) => [metric, number as number])),
  };
}

function metricPoint(input: MetricInput, source: DataSource) {
const point = new Point("system_metrics")
    .tag("source_id", input.sourceId)
    .tag("hostname", source.hostname)
    .tag("environment", source.environment)
.tag("region", source.region);
for (const [metric, value] of Object.entries(input.metrics)) point.floatField(metric, value);
return point.timestamp(new Date(input.timestamp));
}

function runPoint(result: IngestionResult, method: "manual" | "generated", status: "success" | "error", sourceId: string, error?: string) {
  const point = new Point("ingestion_runs")
    .tag("method", method)
    .tag("status", status)
 .tag("source_id", sourceId)
    .stringField("run_id", result.runId)
    .intField("processed", result.processed)
    .intField("accepted", result.accepted)
    .intField("rejected", result.rejected)
    .timestamp(new Date());

  if (error) point.stringField("error", error);
  return point;
}

export async function ingestManualMetric(value: unknown): Promise<IngestionResult> {
  const runId = crypto.randomUUID();
  let input: MetricInput;
 let source: DataSource;

  try {
const [activeSources, activeThresholds] = await Promise.all([
getDataSources().then((items) => items.filter((item) => item.active)),
getThresholds().then((items) => items.filter((item) => item.active)),
]);
input = validateMetricInput(value, new Set(activeSources.map((item) => item.id)), new Set(activeThresholds.map((item) => item.metric)));
 source = activeSources.find((item) => item.id === input.sourceId)!;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid ingestion input";
    const result = { runId, processed: 1, accepted: 0, rejected: 1 };
    const env = getServerEnv();
    const writeApi = getInfluxDB().getWriteApi(env.INFLUXDB_ORG, env.INFLUXDB_BUCKET, "ns");
 writeApi.writePoint(runPoint(result, "manual", "error", typeof (value as Record<string, unknown>)?.sourceId === "string" ? String((value as Record<string, unknown>).sourceId) : "unknown", message));
    await writeApi.close();
    throw new Error(message);
  }

  const result = { runId, processed: 1, accepted: 1, rejected: 0 };
  const env = getServerEnv();
  const writeApi = getInfluxDB().getWriteApi(env.INFLUXDB_ORG, env.INFLUXDB_BUCKET, "ns");
 writeApi.writePoint(metricPoint(input, source));
 writeApi.writePoint(runPoint(result, "manual", "success", input.sourceId));
  await writeApi.close();
  return result;
}