"use client";

import { FormEvent, useEffect, useState } from "react";

type Result = { ok: boolean; accepted?: number; rejected?: number; runId?: string; error?: string };
type Threshold = { metric: string; label: string; unit: string; active: boolean };

export default function IngestionPage() {
  const [result, setResult] = useState<Result | null>(null);
  const [submitting, setSubmitting] = useState(false);
 const [sources, setSources] = useState<Array<{ id: string; active: boolean }>>([]);
const [thresholds, setThresholds] = useState<Threshold[]>([]);

 useEffect(() => {
fetch("/api/operations", { cache: "no-store" }).then((response) => response.json()).then((body) => {
setSources(body.dataSources.filter((source: { active: boolean }) => source.active));
setThresholds(body.thresholds.filter((threshold: Threshold) => threshold.active));
});
 }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setResult(null);
    const form = new FormData(event.currentTarget);
    const payload = {
      sourceId: form.get("sourceId"),
      timestamp: form.get("timestamp"),
metrics: Object.fromEntries(thresholds.map((threshold) => [threshold.metric, Number(form.get(threshold.metric))])),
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
 {sources.map((source) => <option key={source.id} value={source.id}>{source.id}</option>)}
          </select>
        </label>
        <label>
          Timestamp
          <input name="timestamp" type="datetime-local" step="1" required />
        </label>
{thresholds.map((threshold) => <label key={threshold.metric}>
{threshold.label} ({threshold.unit})
<input name={threshold.metric} type="number" step="any" required />
</label>)}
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