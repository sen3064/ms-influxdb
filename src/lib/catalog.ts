export const defaultSources = {
  "server-01": { hostname: "app-01", environment: "production", region: "jakarta" },
  "server-02": { hostname: "app-02", environment: "production", region: "singapore" },
  "server-03": { hostname: "dev-01", environment: "development", region: "jakarta" },
} as const;

export const defaultMetrics = {
  cpu_usage: { label: "CPU Usage", unit: "%", warning: 70, critical: 85 },
  memory_usage: { label: "Memory Usage", unit: "%", warning: 75, critical: 90 },
  disk_usage: { label: "Disk Usage", unit: "%", warning: 80, critical: 90 },
  temperature: { label: "Temperature", unit: "°C", warning: 70, critical: 85 },
} as const;