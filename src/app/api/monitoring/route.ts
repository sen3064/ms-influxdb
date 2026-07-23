import { NextResponse } from "next/server";
import { getMonitoringData, parseMonitoringQuery } from "@/lib/monitoring";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const query = parseMonitoringQuery(new URL(request.url).searchParams);
    return NextResponse.json(await getMonitoringData(query));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Monitoring query failed";
    const invalid = message.includes("must be supported") || message.includes("must be an existing source");
    return NextResponse.json({ error: message }, { status: invalid ? 400 : 500 });
  }
}