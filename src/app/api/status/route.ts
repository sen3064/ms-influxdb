import { getInfluxStatus } from "@/lib/influxdb";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getInfluxStatus();
  return Response.json(status, { status: status.ok ? 200 : 503 });
}