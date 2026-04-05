import { NextRequest, NextResponse } from "next/server";
import { getPerpDashboardData } from "@/lib/perp-queries";
import { SUPPORTED_CHAINS } from "@/lib/subgraph";
import type { Period } from "@/lib/types";

const VALID_PERIODS = new Set(["24h", "7d", "30d", "all"]);
const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { data: unknown; ts: number }>();

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const period = (searchParams.get("period") || "30d") as Period;
  const chain = searchParams.get("chain");

  if (!VALID_PERIODS.has(period)) {
    return NextResponse.json({ error: "Invalid period" }, { status: 400 });
  }
  if (chain && !SUPPORTED_CHAINS.includes(chain)) {
    return NextResponse.json({ error: "Invalid chain" }, { status: 400 });
  }

  const cacheKey = `perp:${period}:${chain || "all"}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json(cached.data);
  }

  try {
    const data = await getPerpDashboardData(period, chain || undefined);
    cache.set(cacheKey, { data, ts: Date.now() });
    return NextResponse.json(data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("Subgraph query failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
