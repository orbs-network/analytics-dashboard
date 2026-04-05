import { querySubgraph, fromWei, getEndpointName, SUPPORTED_CHAINS } from "./subgraph";
import type { Period } from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */

function periodToDays(period: Period): number | null {
  switch (period) {
    case "24h": return 1;
    case "7d": return 7;
    case "30d": return 30;
    case "all": return null;
  }
}

function periodTimestamp(period: Period): number | null {
  const days = periodToDays(period);
  if (!days) return null;
  return Math.floor(Date.now() / 1000) - days * 86400;
}

export interface PerpKPIs {
  totalVolume: number;
  totalTrades: number;
  totalUsers: number;
  totalFees: number;
  openInterest: number;
  totalLiquidations: number;
}

export interface PerpEndpointRow {
  endpoint: string;
  volume: number;
  trades: number;
  fees: number;
}

export interface PerpTimeSeriesPoint {
  timestamp: string;
  value: number;
  group: string;
}

export interface PerpDashboardData {
  kpis: PerpKPIs;
  endpointTable: PerpEndpointRow[];
  volumeByEndpoint: PerpTimeSeriesPoint[];
  tradesByEndpoint: PerpTimeSeriesPoint[];
  usersByEndpoint: PerpTimeSeriesPoint[];
  feesByEndpoint: PerpTimeSeriesPoint[];
  openInterestByEndpoint: PerpTimeSeriesPoint[];
}

// ── KPIs from TotalHistory ──

async function getKPIs(chain: string, period: Period): Promise<{ kpis: PerpKPIs; endpointTable: PerpEndpointRow[] }> {
  const since = periodTimestamp(period);

  if (period === "all") {
    // Use TotalHistory for cumulative
    const data = await querySubgraph(chain, `{
      totalHistories(first: 100) {
        id
        tradeVolume
        quotesCount
        platformFee
      }
      partyALiquidations(first: 1000) { id }
    }`);

    let totalVolume = 0, totalTrades = 0, totalFees = 0;
    const endpointTable: PerpEndpointRow[] = [];

    for (const h of data.totalHistories) {
      const vol = fromWei(h.tradeVolume);
      const trades = parseInt(h.quotesCount);
      const fees = fromWei(h.platformFee);
      totalVolume += vol;
      totalTrades += trades;
      totalFees += fees;
      endpointTable.push({
        endpoint: getEndpointName(h.id),
        volume: vol,
        trades,
        fees,
      });
    }

    return {
      kpis: {
        totalVolume,
        totalTrades,
        totalUsers: 0, // filled from daily
        totalFees,
        openInterest: 0,
        totalLiquidations: data.partyALiquidations.length,
      },
      endpointTable,
    };
  }

  // For time-bounded periods, aggregate from DailyHistory
  const data = await querySubgraph(chain, `{
    dailyHistories(first: 1000, where: { timestamp_gte: ${since} }, orderBy: timestamp, orderDirection: desc) {
      id
      tradeVolume
      quotesCount
      activeUsers
      platformFee
      openInterest
      timestamp
      accountSource
    }
    partyALiquidations(where: { timestamp_gte: "${since}" }, first: 1000) { id }
  }`);

  let totalVolume = 0, totalTrades = 0, totalFees = 0, latestOI = 0;
  const activeUsersSet = new Set<string>();
  const byEndpoint = new Map<string, { volume: number; trades: number; fees: number }>();

  for (const h of data.dailyHistories) {
    const vol = fromWei(h.tradeVolume);
    const trades = parseInt(h.quotesCount);
    const fees = fromWei(h.platformFee);
    const oi = fromWei(h.openInterest);
    const name = getEndpointName(h.accountSource);

    totalVolume += vol;
    totalTrades += trades;
    totalFees += fees;
    if (oi > latestOI) latestOI = oi;

    const existing = byEndpoint.get(name) || { volume: 0, trades: 0, fees: 0 };
    existing.volume += vol;
    existing.trades += trades;
    existing.fees += fees;
    byEndpoint.set(name, existing);

    if (parseInt(h.activeUsers + "") > 0) {
      activeUsersSet.add(`${h.accountSource}_${h.timestamp}`);
    }
  }

  const endpointTable: PerpEndpointRow[] = [...byEndpoint.entries()].map(([endpoint, v]) => ({
    endpoint,
    ...v,
  }));

  return {
    kpis: {
      totalVolume,
      totalTrades,
      totalUsers: activeUsersSet.size,
      totalFees,
      openInterest: latestOI,
      totalLiquidations: data.partyALiquidations.length,
    },
    endpointTable,
  };
}

// ── Time series from DailyHistory ──

async function getTimeSeries(chain: string, period: Period): Promise<{
  volumeByEndpoint: PerpTimeSeriesPoint[];
  tradesByEndpoint: PerpTimeSeriesPoint[];
  usersByEndpoint: PerpTimeSeriesPoint[];
  feesByEndpoint: PerpTimeSeriesPoint[];
  openInterestByEndpoint: PerpTimeSeriesPoint[];
}> {
  const since = periodTimestamp(period);
  const whereClause = since ? `where: { timestamp_gte: ${since} }` : "";

  const data = await querySubgraph(chain, `{
    dailyHistories(first: 1000, ${whereClause}, orderBy: timestamp, orderDirection: asc) {
      tradeVolume
      quotesCount
      activeUsers
      platformFee
      openInterest
      timestamp
      accountSource
    }
  }`);

  const volume: PerpTimeSeriesPoint[] = [];
  const trades: PerpTimeSeriesPoint[] = [];
  const users: PerpTimeSeriesPoint[] = [];
  const fees: PerpTimeSeriesPoint[] = [];
  const oi: PerpTimeSeriesPoint[] = [];

  for (const h of data.dailyHistories) {
    const ts = new Date(parseInt(h.timestamp) * 1000).toISOString().split("T")[0];
    const group = getEndpointName(h.accountSource);

    volume.push({ timestamp: ts, value: fromWei(h.tradeVolume), group });
    trades.push({ timestamp: ts, value: parseInt(h.quotesCount), group });
    users.push({ timestamp: ts, value: parseInt(h.activeUsers), group });
    fees.push({ timestamp: ts, value: fromWei(h.platformFee), group });
    oi.push({ timestamp: ts, value: fromWei(h.openInterest), group });
  }

  return {
    volumeByEndpoint: volume,
    tradesByEndpoint: trades,
    usersByEndpoint: users,
    feesByEndpoint: fees,
    openInterestByEndpoint: oi,
  };
}

// ── Merge helpers ──

function mergeKPIs(results: { kpis: PerpKPIs; endpointTable: PerpEndpointRow[] }[]): { kpis: PerpKPIs; endpointTable: PerpEndpointRow[] } {
  const kpis: PerpKPIs = { totalVolume: 0, totalTrades: 0, totalUsers: 0, totalFees: 0, openInterest: 0, totalLiquidations: 0 };
  const allRows: PerpEndpointRow[] = [];
  for (const r of results) {
    kpis.totalVolume += r.kpis.totalVolume;
    kpis.totalTrades += r.kpis.totalTrades;
    kpis.totalUsers += r.kpis.totalUsers;
    kpis.totalFees += r.kpis.totalFees;
    kpis.openInterest += r.kpis.openInterest;
    kpis.totalLiquidations += r.kpis.totalLiquidations;
    allRows.push(...r.endpointTable);
  }
  return { kpis, endpointTable: allRows };
}

type TimeSeriesResult = {
  volumeByEndpoint: PerpTimeSeriesPoint[];
  tradesByEndpoint: PerpTimeSeriesPoint[];
  usersByEndpoint: PerpTimeSeriesPoint[];
  feesByEndpoint: PerpTimeSeriesPoint[];
  openInterestByEndpoint: PerpTimeSeriesPoint[];
};

function mergeTimeSeries(results: TimeSeriesResult[]): TimeSeriesResult {
  return {
    volumeByEndpoint: results.flatMap(r => r.volumeByEndpoint),
    tradesByEndpoint: results.flatMap(r => r.tradesByEndpoint),
    usersByEndpoint: results.flatMap(r => r.usersByEndpoint),
    feesByEndpoint: results.flatMap(r => r.feesByEndpoint),
    openInterestByEndpoint: results.flatMap(r => r.openInterestByEndpoint),
  };
}

// ── Full dashboard (all chains) ──

export async function getPerpDashboardData(period: Period, chain?: string): Promise<PerpDashboardData> {
  const chains = chain ? [chain] : SUPPORTED_CHAINS;

  const [kpiResults, tsResults] = await Promise.all([
    Promise.all(chains.map(c => getKPIs(c, period).catch(() => ({ kpis: { totalVolume: 0, totalTrades: 0, totalUsers: 0, totalFees: 0, openInterest: 0, totalLiquidations: 0 }, endpointTable: [] })))),
    Promise.all(chains.map(c => getTimeSeries(c, period).catch(() => ({ volumeByEndpoint: [], tradesByEndpoint: [], usersByEndpoint: [], feesByEndpoint: [], openInterestByEndpoint: [] })))),
  ]);

  const merged = mergeKPIs(kpiResults);
  const mergedTS = mergeTimeSeries(tsResults);

  return {
    kpis: merged.kpis,
    endpointTable: merged.endpointTable,
    ...mergedTS,
  };
}
