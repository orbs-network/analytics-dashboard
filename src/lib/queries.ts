import { getESClient, ES_INDEX } from "./elasticsearch";
import type {
  KPIs,
  TimeSeriesPoint,
  TableRow,
  EventType,
  OrderType,
  Period,
} from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */

function periodToRange(period: Period): any | null {
  if (period === "all") return null;
  const map: Record<string, string> = { "24h": "now-24h", "7d": "now-7d", "30d": "now-30d" };
  return { range: { timestamp: { gte: map[period] } } };
}

function orderTypeFilter(orderType?: OrderType): any | null {
  if (!orderType) return null;
  const isLimit = orderType === "dLIMIT";
  return { term: { "orderDetails.isLimit": isLimit } };
}

function buildFilters(eventType: EventType, period: Period, orderType?: OrderType, dex?: string): any[] {
  const filters: any[] = [
    { term: { "eventType.keyword": eventType } },
  ];
  const range = periodToRange(period);
  if (range) filters.push(range);
  const ot = orderTypeFilter(orderType);
  if (ot) filters.push(ot);
  if (dex) filters.push({ term: { "dex.keyword": dex } });
  return filters;
}

// ── KPIs ──

async function countByEvent(eventType: EventType, period: Period, orderType?: OrderType, dex?: string): Promise<number> {
  const client = getESClient();
  const res = await client.count({
    index: ES_INDEX,
    query: { bool: { filter: buildFilters(eventType, period, orderType, dex) } },
  });
  return res.count;
}

async function sumField(
  eventType: EventType,
  field: string,
  period: Period,
  orderType?: OrderType,
  dex?: string
): Promise<number> {
  const client = getESClient();
  const res = await client.search({
    index: ES_INDEX,
    size: 0,
    query: { bool: { filter: buildFilters(eventType, period, orderType, dex) } },
    aggs: { total: { sum: { field } } },
  });
  const aggs = res.aggregations as any;
  return aggs?.total?.value || 0;
}

export async function getKPIs(period: Period, orderType?: OrderType, dex?: string): Promise<KPIs> {
  const [totalCreated, totalFilled, totalCancelled, volumeCreated, volumeFilled, volumeFees] =
    await Promise.all([
      countByEvent("OrderCreated", period, orderType, dex),
      countByEvent("OrderFilled", period, orderType, dex),
      countByEvent("OrderCanceled", period, orderType, dex),
      sumField("OrderCreated", "orderDetails.srcAmount.usd", period, orderType, dex),
      sumField("OrderFilled", "dstAmount.usd", period, orderType, dex),
      sumField("OrderFilled", "fee.usd", period, orderType, dex),
    ]);
  return { totalCreated, totalFilled, totalCancelled, volumeCreated, volumeFilled, volumeFees };
}

// ── Time series ──

function histogramInterval(period: Period): string {
  switch (period) {
    case "24h": return "1h";
    case "7d": return "1d";
    case "30d": return "1d";
    case "all": return "1w";
  }
}

async function timeSeriesByGroup(
  eventType: EventType,
  groupField: string,
  valueField: string | null, // null = count
  period: Period,
  orderType?: OrderType,
  dex?: string
): Promise<TimeSeriesPoint[]> {
  const client = getESClient();

  const dateAgg: any = {
    over_time: {
      date_histogram: {
        field: "timestamp",
        calendar_interval: histogramInterval(period),
        min_doc_count: 0,
      },
      ...(valueField
        ? { aggs: { val: { sum: { field: valueField } } } }
        : {}),
    },
  };

  const res = await client.search({
    index: ES_INDEX,
    size: 0,
    query: { bool: { filter: buildFilters(eventType, period, orderType, dex) } },
    aggs: {
      by_group: {
        terms: { field: `${groupField}.keyword`, size: 50 },
        aggs: dateAgg,
      },
    },
  });

  const aggs = res.aggregations as any;
  const points: TimeSeriesPoint[] = [];
  for (const bucket of aggs.by_group.buckets) {
    for (const timeBucket of bucket.over_time.buckets) {
      points.push({
        timestamp: timeBucket.key_as_string,
        value: valueField ? (timeBucket.val?.value || 0) : timeBucket.doc_count,
        group: bucket.key,
      });
    }
  }
  return points;
}

// ── Tables ──

async function getTable(
  eventType: EventType,
  volumeField: string,
  period: Period,
  orderType?: OrderType,
  includeFees = false,
  dex?: string
): Promise<TableRow[]> {
  const client = getESClient();
  const subAggs: any = {
    vol_sum: { sum: { field: volumeField } },
    vol_max: { max: { field: volumeField } },
    chains: { terms: { field: "chain.keyword", size: 1 } },
  };
  if (includeFees) {
    subAggs.fee_sum = { sum: { field: "fee.usd" } };
    subAggs.fee_max = { max: { field: "fee.usd" } };
  }

  const res = await client.search({
    index: ES_INDEX,
    size: 0,
    query: { bool: { filter: buildFilters(eventType, period, orderType, dex) } },
    aggs: {
      by_dex: {
        terms: { field: "dex.keyword", size: 50 },
        aggs: subAggs,
      },
    },
  });

  const result = res.aggregations as any;
  return result.by_dex.buckets.map((b: any) => ({
    dex: b.key,
    chain: b.chains.buckets[0]?.key || "unknown",
    count: b.doc_count,
    volumeSum: b.vol_sum.value || 0,
    volumeMax: b.vol_max.value || 0,
    feeSum: includeFees ? b.fee_sum.value || 0 : undefined,
    feeMax: includeFees ? b.fee_max.value || 0 : undefined,
  }));
}

// ── Full dashboard data ──

export async function getDashboardData(period: Period, orderType?: OrderType, dex?: string) {
  const [
    kpis,
    createdByChain,
    filledByChain,
    cancelledByChain,
    createdByDex,
    filledByDex,
    cancelledByDex,
    volumeCreatedByChain,
    volumeFilledByChain,
    volumeFeesByChain,
    volumeCreatedByDex,
    volumeFilledByDex,
    volumeFeesByDex,
    createdTable,
    filledTable,
  ] = await Promise.all([
    getKPIs(period, orderType, dex),
    timeSeriesByGroup("OrderCreated", "chain", null, period, orderType, dex),
    timeSeriesByGroup("OrderFilled", "chain", null, period, orderType, dex),
    timeSeriesByGroup("OrderCanceled", "chain", null, period, orderType, dex),
    timeSeriesByGroup("OrderCreated", "dex", null, period, orderType, dex),
    timeSeriesByGroup("OrderFilled", "dex", null, period, orderType, dex),
    timeSeriesByGroup("OrderCanceled", "dex", null, period, orderType, dex),
    timeSeriesByGroup("OrderCreated", "chain", "orderDetails.srcAmount.usd", period, orderType, dex),
    timeSeriesByGroup("OrderFilled", "chain", "dstAmount.usd", period, orderType, dex),
    timeSeriesByGroup("OrderFilled", "chain", "fee.usd", period, orderType, dex),
    timeSeriesByGroup("OrderCreated", "dex", "orderDetails.srcAmount.usd", period, orderType, dex),
    timeSeriesByGroup("OrderFilled", "dex", "dstAmount.usd", period, orderType, dex),
    timeSeriesByGroup("OrderFilled", "dex", "fee.usd", period, orderType, dex),
    getTable("OrderCreated", "orderDetails.srcAmount.usd", period, orderType, false, dex),
    getTable("OrderFilled", "dstAmount.usd", period, orderType, true, dex),
  ]);

  return {
    kpis,
    createdByChain, filledByChain, cancelledByChain,
    createdByDex, filledByDex, cancelledByDex,
    volumeCreatedByChain, volumeFilledByChain, volumeFeesByChain,
    volumeCreatedByDex, volumeFilledByDex, volumeFeesByDex,
    createdTable, filledTable,
  };
}
