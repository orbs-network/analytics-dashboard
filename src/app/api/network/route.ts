import { NextResponse } from "next/server";
import { getNetworkDashboardData } from "@/lib/network-queries";

const CACHE_TTL_MS = 60_000;
let cache: { data: unknown; ts: number } | null = null;

export async function GET() {
  if (cache && Date.now() - cache.ts < CACHE_TTL_MS) {
    return NextResponse.json(cache.data);
  }

  try {
    const data = await getNetworkDashboardData();
    cache = { data, ts: Date.now() };
    return NextResponse.json(data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("Network data fetch failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
