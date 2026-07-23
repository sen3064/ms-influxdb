import { NextResponse } from "next/server";
import { getExplorerData, parseExplorerQuery } from "@/lib/explorer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
 try {
 return NextResponse.json(await getExplorerData(await parseExplorerQuery(new URL(request.url).searchParams)));
 } catch (error) {
  const message = error instanceof Error ? error.message : "Explorer query failed";
  const invalid = message.includes("must") || message.includes("required");
  return NextResponse.json({ error: message }, { status: invalid ? 400 : 500 });
 }
}