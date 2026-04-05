import { NextRequest, NextResponse } from "next/server";
import { getDashboardData } from "@/lib/queries";
import type { Period, OrderType } from "@/lib/types";

const VALID_PERIODS = new Set(["24h", "7d", "30d", "all"]);
const VALID_ORDER_TYPES = new Set(["dTWAP", "dLIMIT"]);

const CACHE_TTL_MS = 60_000; // 1 minute
const cache = new Map<string, { data: unknown; ts: number }>();

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const period = (searchParams.get("period") || "30d") as Period;
  const orderType = searchParams.get("orderType") as OrderType | null;
  const dex = searchParams.get("dex");

  if (!VALID_PERIODS.has(period)) {
    return NextResponse.json({ error: "Invalid period" }, { status: 400 });
  }
  if (orderType && !VALID_ORDER_TYPES.has(orderType)) {
    return NextResponse.json({ error: "Invalid orderType" }, { status: 400 });
  }

  const cacheKey = `${period}:${orderType || ""}:${dex || ""}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json(cached.data);
  }

  try {
    const data = await getDashboardData(period, orderType || undefined, dex || undefined);
    cache.set(cacheKey, { data, ts: Date.now() });
    return NextResponse.json(data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("ES query failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
