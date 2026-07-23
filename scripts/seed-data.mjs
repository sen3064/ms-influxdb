import { InfluxDB, Point } from "@influxdata/influxdb-client";

const requiredKeys = ["INFLUXDB_URL", "INFLUXDB_TOKEN", "INFLUXDB_ORG", "INFLUXDB_BUCKET"];
const missing = requiredKeys.filter((key) => !process.env[key]?.trim());
if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);

const sources = [
  { sourceId: "server-01", hostname: "app-01", environment: "production", region: "jakarta" },
  { sourceId: "server-02", hostname: "app-02", environment: "production", region: "singapore" },
  { sourceId: "server-03", hostname: "dev-01", environment: "development", region: "jakarta" },
];
const intervalsPerSource = 336;
const intervalMs = 5 * 60 * 1000;
const end = new Date(Math.floor(Date.now() / intervalMs) * intervalMs);
const start = new Date(end.getTime() - (intervalsPerSource - 1) * intervalMs);
const runId = crypto.randomUUID();

function reading(sourceIndex, index) {
  const wave = Math.sin((index + sourceIndex * 4) / 11);
  const spike = index % 79 === 0 ? 32 : 0;
  return {
    cpu: Math.min(99, 48 + sourceIndex * 5 + wave * 18 + spike),
    memory: Math.min(98, 57 + sourceIndex * 4 + Math.cos(index / 17) * 12 + spike / 2),
    disk: 44 + sourceIndex * 9 + index * 0.035,
    temperature: Math.min(96, 55 + sourceIndex * 3 + wave * 10 + spike / 2),
  };
}

const client = new InfluxDB({ url: process.env.INFLUXDB_URL, token: process.env.INFLUXDB_TOKEN });
const writeApi = client.getWriteApi(process.env.INFLUXDB_ORG, process.env.INFLUXDB_BUCKET, "ns", {
  batchSize: 500,
});

let accepted = 0;
for (const [sourceIndex, source] of sources.entries()) {
  for (let index = 0; index < intervalsPerSource; index += 1) {
    const value = reading(sourceIndex, index);
    const timestamp = new Date(start.getTime() + index * intervalMs);
    writeApi.writePoint(
      new Point("system_metrics")
        .tag("source_id", source.sourceId)
        .tag("hostname", source.hostname)
        .tag("environment", source.environment)
        .tag("region", source.region)
        .floatField("cpu_usage", value.cpu)
        .floatField("memory_usage", value.memory)
        .floatField("disk_usage", value.disk)
        .floatField("temperature", value.temperature)
        .timestamp(timestamp),
    );
    accepted += 1;
  }
}

const rejectedErrors = [
  "timestamp must be a valid date",
  "memoryUsage must be a finite number",
  "sourceId must be an existing source",
];
writeApi.writePoint(
  new Point("ingestion_runs")
    .tag("method", "generated")
    .tag("status", "partial")
 .tag("source_id", "all sources")
    .stringField("run_id", runId)
    .intField("processed", accepted + rejectedErrors.length)
    .intField("accepted", accepted)
    .intField("rejected", rejectedErrors.length)
    .stringField("error", rejectedErrors.join("; "))
    .timestamp(new Date()),
);

await writeApi.close();

const queryApi = client.getQueryApi(process.env.INFLUXDB_ORG);
const flux = `
from(bucket: "${process.env.INFLUXDB_BUCKET}")
  |> range(start: ${start.toISOString()}, stop: ${new Date(end.getTime() + intervalMs).toISOString()})
  |> filter(fn: (r) => r._measurement == "system_metrics" and r._field == "cpu_usage")
  |> group(columns: ["source_id"])
  |> count()
`;
const counts = [];
await new Promise((resolve, reject) => {
  queryApi.queryRows(flux, {
    next(row, tableMeta) {
      const record = tableMeta.toObject(row);
      counts.push({ sourceId: record.source_id, points: record._value });
    },
    error: reject,
    complete: resolve,
  });
});

const verified = counts.length === sources.length && counts.every((item) => item.points === intervalsPerSource);
console.log(JSON.stringify({
  runId,
  processed: accepted + rejectedErrors.length,
  accepted,
  rejected: rejectedErrors.length,
  fields: ["cpu_usage", "memory_usage", "disk_usage", "temperature"],
  start: start.toISOString(),
  end: end.toISOString(),
  counts,
  verified,
}, null, 2));

if (!verified) throw new Error("Seed verification failed");