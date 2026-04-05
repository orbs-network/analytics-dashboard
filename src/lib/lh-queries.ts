import { getESClient } from "./elasticsearch";

/* eslint-disable @typescript-eslint/no-explicit-any */

const LH_INDEX = "orbs-clob-poc10*";

// DEX → chain label mapping (matches daily report)
const DEX_CHAIN: Record<string, string> = {
  QuickSwap: "Polygon",
  Thena: "BSC",
  swapx: "Sonic",
  spookyswap: "Fantom",
  lynex: "Linea",
  fenix: "Blast",
};

export interface LHDex {
  key: string;
  label: string;
  chain: string;
}

export interface LHTimeSeriesPoint {
  date: string;
  daily: number;
  cumulative: number;
}

export interface LHDexVolume {
  dex: string;
  chain: string;
  volume: number;
  fees: number;
  trades: number;
  maxTrade: number;
}

export interface LHKPIs {
  totalVolume: number;
  totalFees: number;
  totalTrades: number;
  volume24h: number;
  volume7d: number;
  volume30d: number;
  fees24h: number;
  fees7d: number;
  fees30d: number;
}

export interface LHDashboardData {
  kpis: LHKPIs;
  volumeTimeSeries: LHTimeSeriesPoint[];
  feesTimeSeries: LHTimeSeriesPoint[];
  volumeByDex: LHDexVolume[];
  availableDexes: LHDex[];
}

// ---------- Base filter for mined LH swaps ----------

function baseFilters(dex?: string): any[] {
  const filters: any[] = [
    { match_phrase: { "txStatus.keyword": "Mined" } },
    { range: { amountInUSD: { gte: 0, lt: 100000 } } },
  ];
  if (dex) {
    filters.push({ match_phrase: { "dex.keyword": dex } });
  }
  return filters;
}

// ---------- KPI: sum volume/fees for a time range ----------

async function sumForPeriod(days: number, dex?: string): Promise<{ volume: number; fees: number }> {
  const es = getESClient();
  const filters = baseFilters(dex);
  filters.push({ range: { timestamp: { gte: `now-${days}d`, lte: "now" } } });

  const res: any = await es.search({
    index: LH_INDEX,
    size: 0,
    query: { bool: { filter: filters } },
    aggs: {
      volume: { sum: { field: "amountInUSD" } },
      fees: { sum: { field: "feeOutAmountUsd" } },
    },
  });

  return {
    volume: res.aggregations?.volume?.value || 0,
    fees: res.aggregations?.fees?.value || 0,
  };
}

// ---------- Daily time series ----------

async function getDailyTimeSeries(dex?: string): Promise<{ volume: LHTimeSeriesPoint[]; fees: LHTimeSeriesPoint[] }> {
  const es = getESClient();
  const res: any = await es.search({
    index: LH_INDEX,
    size: 0,
    query: { bool: { filter: baseFilters(dex) } },
    aggs: {
      daily: {
        date_histogram: {
          field: "timestamp",
          calendar_interval: "day",
          format: "yyyy-MM-dd",
        },
        aggs: {
          volume: { sum: { field: "amountInUSD" } },
          fees: { sum: { field: "feeOutAmountUsd" } },
        },
      },
    },
  });

  const buckets = res.aggregations?.daily?.buckets || [];
  let cumVol = 0;
  let cumFees = 0;

  const volume: LHTimeSeriesPoint[] = [];
  const fees: LHTimeSeriesPoint[] = [];

  for (const b of buckets) {
    const date = b.key_as_string;
    const dailyVol = b.volume?.value || 0;
    const dailyFees = b.fees?.value || 0;
    cumVol += dailyVol;
    cumFees += dailyFees;
    volume.push({ date, daily: dailyVol, cumulative: cumVol });
    fees.push({ date, daily: dailyFees, cumulative: cumFees });
  }

  return { volume, fees };
}

// ---------- Volume breakdown by DEX ----------

async function getVolumeByDex(): Promise<LHDexVolume[]> {
  const es = getESClient();
  const res: any = await es.search({
    index: LH_INDEX,
    size: 0,
    query: { bool: { filter: baseFilters() } },
    aggs: {
      by_dex: {
        terms: { field: "dex.keyword", size: 20 },
        aggs: {
          volume: { sum: { field: "amountInUSD" } },
          fees: { sum: { field: "feeOutAmountUsd" } },
          max_trade: { max: { field: "amountInUSD" } },
        },
      },
    },
  });

  const buckets = res.aggregations?.by_dex?.buckets || [];
  return buckets.map((b: any) => ({
    dex: b.key,
    chain: DEX_CHAIN[b.key] || "Unknown",
    volume: b.volume?.value || 0,
    fees: b.fees?.value || 0,
    trades: b.doc_count,
    maxTrade: b.max_trade?.value || 0,
  })).sort((a: LHDexVolume, b: LHDexVolume) => b.volume - a.volume);
}

// ---------- Main ----------

export async function getLHDashboardData(dex?: string): Promise<LHDashboardData> {
  const [timeSeries, volumeByDex, d1, d7, d30] = await Promise.all([
    getDailyTimeSeries(dex),
    getVolumeByDex(),
    sumForPeriod(1, dex),
    sumForPeriod(7, dex),
    sumForPeriod(30, dex),
  ]);

  const totalVolume = timeSeries.volume.length > 0
    ? timeSeries.volume[timeSeries.volume.length - 1].cumulative
    : 0;
  const totalFees = timeSeries.fees.length > 0
    ? timeSeries.fees[timeSeries.fees.length - 1].cumulative
    : 0;

  const availableDexes: LHDex[] = volumeByDex.map((d) => ({
    key: d.dex,
    label: d.dex,
    chain: d.chain,
  }));

  return {
    kpis: {
      totalVolume,
      totalFees,
      totalTrades: volumeByDex.reduce((sum, d) => sum + d.trades, 0),
      volume24h: d1.volume,
      volume7d: d7.volume,
      volume30d: d30.volume,
      fees24h: d1.fees,
      fees7d: d7.fees,
      fees30d: d30.fees,
    },
    volumeTimeSeries: timeSeries.volume,
    feesTimeSeries: timeSeries.fees,
    volumeByDex,
    availableDexes,
  };
}
