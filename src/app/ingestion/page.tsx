"use client";

import { FormEvent, useState } from "react";

type Result = { ok: boolean; accepted?: number; rejected?: number; runId?: string; error?: string };

export default function IngestionPage() {
  const [result, setResult] = useState<Result | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setResult(null);
    const form = new FormData(event.currentTarget);
    const payload = {
      sourceId: form.get("sourceId"),
      timestamp: form.get("timestamp"),
      cpuUsage: Number(form.get("cpuUsage")),
      memoryUsage: Number(form.get("memoryUsage")),
      diskUsage: Number(form.get("diskUsage")),
      temperature: Number(form.get("temperature")),
    };

    try {
      const response = await fetch("/api/ingestion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setResult((await response.json()) as Result);
    } catch {
      setResult({ ok: false, error: "Could not reach ingestion API" });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <section className="hero">
        <p className="eyebrow">Sprint 1</p>
        <h1>Manual Ingestion</h1>
        <p>Write one validated telemetry point to InfluxDB.</p>
      </section>

      <form className="panel ingestion-form" onSubmit={submit}>
        <label>
          Data source
          <select name="sourceId" required defaultValue="server-01">
            <option value="server-01">server-01</option>
            <option value="server-02">server-02</option>
            <option value="server-03">server-03</option>
          </select>
        </label>
        <label>
          Timestamp
          <input name="timestamp" type="datetime-local" step="1" required />
        </label>
        <label>
          CPU usage (%)
          <input name="cpuUsage" type="number" step="any" required />
        </label>
        <label>
          Memory usage (%)
          <input name="memoryUsage" type="number" step="any" required />
        </label>
        <label>
          Disk usage (%)
          <input name="diskUsage" type="number" step="any" required />
        </label>
        <label>
          Temperature (°C)
          <input name="temperature" type="number" step="any" required />
        </label>
        <button type="submit" disabled={submitting}>{submitting ? "Writing…" : "Write point"}</button>
        {result && (
          <p className={result.ok ? "success-message" : "error-message"} role="status">
            {result.ok
              ? `Accepted ${result.accepted} point. Run ${result.runId}`
              : result.error}
          </p>
        )}
      </form>
    </>
  );
}