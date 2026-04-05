import { getESClient } from "./elasticsearch";

/* eslint-disable @typescript-eslint/no-explicit-any */

const AGENTIC_INDEX = "orbs-ordersink*";
const AGENTIC_START = "2026-03-22T11:00:00Z";

const CHAIN_NAMES: Record<number, string> = {
  1: "Ethereum",
  56: "BSC",
  137: "Polygon",
  42161: "Arbitrum",
  8453: "Base",
};

export interface AgenticOrder {
  orderHash: string;
  orderType: string;
  orderStatus: string;
  finalState: string;
  description: string;
  chainId: number;
  chainName: string;
  totalUSD: number;
  chunksCompleted: number;
  chunksTotal: number;
  inputToken: string;
  outputToken: string;
  timestamp: string;
}

export interface AgenticDailyPoint {
  date: string;
  orders: number;
  completed: number;
  wallets: number;
}

export interface AgenticKPIs {
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  totalVolumeUSD: number;
  totalEvents: number;
  uniqueWallets: number;
}

export interface AgenticDashboardData {
  kpis: AgenticKPIs;
  orders: AgenticOrder[];
  dailyTrend: AgenticDailyPoint[];
}

// ---------- Base filters ----------

function baseFilters() {
  return [
    { match_phrase: { environment: "agent" } },
    { range: { timestamp: { gte: AGENTIC_START } } },
  ];
}

// ---------- Extract swapper addresses from surplus logLines ----------

async function getWalletsByDay(): Promise<{ byDay: Record<string, Set<string>>; total: Set<string> }> {
  const es = getESClient();
  const total = new Set<string>();
  const byDay: Record<string, Set<string>> = {};

  // Fetch surplus events that contain swapper addresses
  const res: any = await es.search({
    index: AGENTIC_INDEX,
    size: 1000,
    query: {
      bool: {
        filter: baseFilters(),
        must: [{ match_phrase: { logLine: "surplus event" } }],
      },
    },
    _source: ["logLine", "timestamp"],
  });

  const swapperRe = /"swapper":"(0x[a-fA-F0-9]{40})"/;
  for (const hit of res.hits?.hits || []) {
    const log = hit._source?.logLine || "";
    const m = log.match(swapperRe);
    if (m) {
      const addr = m[1].toLowerCase();
      total.add(addr);
      const day = (hit._source.timestamp || "").slice(0, 10);
      if (day) {
        if (!byDay[day]) byDay[day] = new Set();
        byDay[day].add(addr);
      }
    }
  }

  return { byDay, total };
}

// ---------- Main ----------

export async function getAgenticDashboardData(): Promise<AgenticDashboardData> {
  const es = getESClient();

  const [ordersRes, walletData] = await Promise.all([
    es.search({
      index: AGENTIC_INDEX,
      size: 0,
      query: { bool: { filter: baseFilters() } },
      aggs: {
        by_order: {
          terms: { field: "orderData.orderHash.keyword", size: 500 },
          aggs: {
            latest: {
              top_hits: {
                size: 1,
                sort: [{ timestamp: { order: "desc" } }],
                _source: [
                  "orderData.orderHash",
                  "orderData.orderType",
                  "orderData.orderStatus",
                  "orderData.orderFinalState",
                  "orderData.orderDescription",
                  "orderData.chainId",
                  "orderData.totalUSDAmount",
                  "orderData.chunkIndex",
                  "orderData.expectedChunks",
                  "orderData.numberOfChunks",
                  "orderData.inputToken",
                  "orderData.outputToken",
                  "timestamp",
                ],
              },
            },
          },
        },
        by_day: {
          date_histogram: {
            field: "timestamp",
            calendar_interval: "day",
            format: "yyyy-MM-dd",
          },
          aggs: {
            unique_orders: { cardinality: { field: "orderData.orderHash.keyword" } },
            completed: {
              filter: { term: { "orderData.orderStatus.keyword": "completed" } },
              aggs: { orders: { cardinality: { field: "orderData.orderHash.keyword" } } },
            },
          },
        },
        total_events: { value_count: { field: "timestamp" } },
      },
    }) as any,
    getWalletsByDay(),
  ]);

  // Parse orders
  const orderBuckets = ordersRes.aggregations?.by_order?.buckets || [];
  const totalEvents = ordersRes.aggregations?.total_events?.value || 0;

  const orders: AgenticOrder[] = orderBuckets.map((b: any) => {
    const hit = b.latest.hits.hits[0]?._source;
    if (!hit) return null;
    const od = hit.orderData || {};
    const chainId = od.chainId || 0;
    return {
      orderHash: od.orderHash || b.key,
      orderType: od.orderType || "Unknown",
      orderStatus: od.orderStatus || "",
      finalState: od.orderFinalState || "",
      description: od.orderDescription || "",
      chainId,
      chainName: CHAIN_NAMES[chainId] || `Chain ${chainId}`,
      totalUSD: parseFloat(od.totalUSDAmount) || 0,
      chunksCompleted: od.chunkIndex || 0,
      chunksTotal: od.expectedChunks || od.numberOfChunks || 0,
      inputToken: od.inputToken || "",
      outputToken: od.outputToken || "",
      timestamp: hit.timestamp || "",
    };
  }).filter(Boolean) as AgenticOrder[];

  orders.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const completedOrders = orders.filter((o) => o.orderStatus === "completed").length;

  // Build daily trend
  const dayBuckets = ordersRes.aggregations?.by_day?.buckets || [];
  const dailyTrend: AgenticDailyPoint[] = dayBuckets
    .filter((b: any) => b.unique_orders?.value > 0)
    .map((b: any) => ({
      date: b.key_as_string,
      orders: b.unique_orders?.value || 0,
      completed: b.completed?.orders?.value || 0,
      wallets: walletData.byDay[b.key_as_string]?.size || 0,
    }));

  return {
    kpis: {
      totalOrders: orders.length,
      completedOrders,
      pendingOrders: orders.length - completedOrders,
      totalVolumeUSD: orders.reduce((sum, o) => sum + o.totalUSD, 0),
      totalEvents,
      uniqueWallets: walletData.total.size,
    },
    orders,
    dailyTrend,
  };
}
