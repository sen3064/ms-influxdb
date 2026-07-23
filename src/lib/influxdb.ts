import "server-only";

import { InfluxDB } from "@influxdata/influxdb-client";
import { getServerEnv } from "@/lib/env";

export type InfluxStatus = {
  ok: boolean;
  version: string | null;
  organization: string;
  bucket: string;
  retentionDays: number | null;
  error?: string;
};

export function getInfluxDB() {
  const env = getServerEnv();
  return new InfluxDB({ url: env.INFLUXDB_URL, token: env.INFLUXDB_TOKEN });
}

export async function getInfluxStatus(): Promise<InfluxStatus> {
  let organization = "Not configured";
  let bucket = "Not configured";

  try {
    const env = getServerEnv();
    organization = env.INFLUXDB_ORG;
    bucket = env.INFLUXDB_BUCKET;
    const headers = { Authorization: `Token ${env.INFLUXDB_TOKEN}` };

    const [healthResponse, bucketResponse] = await Promise.all([
      fetch(`${env.INFLUXDB_URL}/health`, { cache: "no-store" }),
      fetch(
        `${env.INFLUXDB_URL}/api/v2/buckets?org=${encodeURIComponent(organization)}&name=${encodeURIComponent(bucket)}`,
        { headers, cache: "no-store" },
      ),
    ]);

    if (!healthResponse.ok || !bucketResponse.ok) {
      throw new Error(`InfluxDB request failed (${healthResponse.status}/${bucketResponse.status})`);
    }

    const health = (await healthResponse.json()) as { status?: string; version?: string };
    const bucketResult = (await bucketResponse.json()) as {
      buckets?: Array<{ retentionRules?: Array<{ everySeconds?: number }> }>;
    };
    const selectedBucket = bucketResult.buckets?.[0];

    if (health.status !== "pass" || !selectedBucket) {
      throw new Error("InfluxDB health or bucket validation failed");
    }

    const retentionSeconds = selectedBucket.retentionRules?.[0]?.everySeconds;

    return {
      ok: true,
      version: health.version ?? null,
      organization,
      bucket,
      retentionDays: retentionSeconds ? retentionSeconds / 86400 : null,
    };
  } catch (error) {
    return {
      ok: false,
      version: null,
      organization,
      bucket,
      retentionDays: null,
      error: error instanceof Error ? error.message : "Unknown InfluxDB connection error",
    };
  }
}