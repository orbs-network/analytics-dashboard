import { NextRequest, NextResponse } from "next/server";
import { getLHDashboardData } from "@/lib/lh-queries";

const CACHE_TTL_MS = 60_000;
const cache: Record<string, { data: unknown; ts: number }> = {};

export async function GET(req: NextRequest) {
  const dex = req.nextUrl.searchParams.get("dex") || "";
  const cacheKey = dex || "__all__";

  const cached = cache[cacheKey];
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json(cached.data);
  }

  try {
    const data = await getLHDashboardData(dex || undefined);
    cache[cacheKey] = { data, ts: Date.now() };
    return NextResponse.json(data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("LH query failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
