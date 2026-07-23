import { getOperationsData, saveDataSource, saveThreshold } from "@/lib/operations";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getOperationsData());
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Operations query failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { entity?: string };
    const result = body.entity === "source"
      ? await saveDataSource(body)
      : body.entity === "threshold"
        ? await saveThreshold(body)
        : (() => { throw new Error("entity must be source or threshold"); })();
    return Response.json({ ok: true, result }, { status: 201 });
  } catch (error) {
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "Operation failed" }, { status: 400 });
  }
}