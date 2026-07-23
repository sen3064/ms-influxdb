import "server-only";

import { Point } from "@influxdata/influxdb-client";
import { getServerEnv } from "@/lib/env";
import { getInfluxDB } from "@/lib/influxdb";

export const sources = {
  "server-01": { hostname: "app-01", environment: "production", region: "jakarta" },
  "server-02": { hostname: "app-02", environment: "production", region: "singapore" },
  "server-03": { hostname: "dev-01", environment: "development", region: "jakarta" },
} as const;

type SourceId = keyof typeof sources;

export type MetricInput = {
  sourceId: SourceId;
  timestamp: string;
  cpuUsage: number;
  memoryUsage: number;
  diskUsage: number;
  temperature: number;
};

export type IngestionResult = {
  runId: string;
  processed: number;
  accepted: number;
  rejected: number;
};

const numericFields = ["cpuUsage", "memoryUsage", "diskUsage", "temperature"] as const;

export function validateMetricInput(value: unknown): MetricInput {
  if (!value || typeof value !== "object") {
    throw new Error("Request body is required");
  }

  const input = value as Record<string, unknown>;
  if (typeof input.sourceId !== "string" || !(input.sourceId in sources)) {
    throw new Error("sourceId must be an existing source");
  }
  if (typeof input.timestamp !== "string" || !input.timestamp.trim()) {
    throw new Error("timestamp is required");
  }

  const timestamp = new Date(input.timestamp);
  if (Number.isNaN(timestamp.getTime())) {
    throw new Error("timestamp must be a valid date");
  }

  for (const field of numericFields) {
    if (typeof input[field] !== "number" || !Number.isFinite(input[field])) {
      throw new Error(`${field} must be a finite number`);
    }
  }

  return {
    sourceId: input.sourceId as SourceId,
    timestamp: timestamp.toISOString(),
    cpuUsage: input.cpuUsage as number,
    memoryUsage: input.memoryUsage as number,
    diskUsage: input.diskUsage as number,
    temperature: input.temperature as number,
  };
}

function metricPoint(input: MetricInput) {
  const source = sources[input.sourceId];
  return new Point("system_metrics")
    .tag("source_id", input.sourceId)
    .tag("hostname", source.hostname)
    .tag("environment", source.environment)
    .tag("region", source.region)
    .floatField("cpu_usage", input.cpuUsage)
    .floatField("memory_usage", input.memoryUsage)
    .floatField("disk_usage", input.diskUsage)
    .floatField("temperature", input.temperature)
    .timestamp(new Date(input.timestamp));
}

function runPoint(result: IngestionResult, method: "manual" | "generated", status: "success" | "error", error?: string) {
  const point = new Point("ingestion_runs")
    .tag("method", method)
    .tag("status", status)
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

  try {
    input = validateMetricInput(value);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid ingestion input";
    const result = { runId, processed: 1, accepted: 0, rejected: 1 };
    const env = getServerEnv();
    const writeApi = getInfluxDB().getWriteApi(env.INFLUXDB_ORG, env.INFLUXDB_BUCKET, "ns");
    writeApi.writePoint(runPoint(result, "manual", "error", message));
    await writeApi.close();
    throw new Error(message);
  }

  const result = { runId, processed: 1, accepted: 1, rejected: 0 };
  const env = getServerEnv();
  const writeApi = getInfluxDB().getWriteApi(env.INFLUXDB_ORG, env.INFLUXDB_BUCKET, "ns");
  writeApi.writePoint(metricPoint(input));
  writeApi.writePoint(runPoint(result, "manual", "success"));
  await writeApi.close();
  return result;
}