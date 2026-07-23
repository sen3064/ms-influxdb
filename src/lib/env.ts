const requiredKeys = ["INFLUXDB_URL", "INFLUXDB_TOKEN", "INFLUXDB_ORG", "INFLUXDB_BUCKET"] as const;

type RequiredKey = (typeof requiredKeys)[number];

export function getServerEnv(): Record<RequiredKey, string> {
  const values = Object.fromEntries(requiredKeys.map((key) => [key, process.env[key]?.trim()]));
  const missing = requiredKeys.filter((key) => !values[key]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  return values as Record<RequiredKey, string>;
}