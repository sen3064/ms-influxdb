import { ingestManualMetric } from "@/lib/ingestion";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Request body must be valid JSON" }, { status: 400 });
  }

  try {
    const result = await ingestManualMetric(body);
    return Response.json({ ok: true, ...result }, { status: 201 });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "Ingestion failed" },
      { status: 400 },
    );
  }
}