export type OrderType = "dTWAP" | "dLIMIT";
export type EventType = "OrderCreated" | "OrderFilled" | "OrderCanceled";
export type Period = "24h" | "7d" | "30d" | "all";

export interface KPIs {
  totalCreated: number;
  totalFilled: number;
  totalCancelled: number;
  volumeCreated: number;
  volumeFilled: number;
  volumeFees: number;
}

export interface TimeSeriesPoint {
  timestamp: string;
  value: number;
  group: string;
}

export interface TableRow {
  dex: string;
  chain: string;
  count: number;
  volumeSum: number;
  volumeMax: number;
  feeSum?: number;
  feeMax?: number;
}

export interface TwapDashboardData {
  kpis: KPIs;
  createdByChain: TimeSeriesPoint[];
  filledByChain: TimeSeriesPoint[];
  cancelledByChain: TimeSeriesPoint[];
  createdByDex: TimeSeriesPoint[];
  filledByDex: TimeSeriesPoint[];
  cancelledByDex: TimeSeriesPoint[];
  volumeCreatedByChain: TimeSeriesPoint[];
  volumeFilledByChain: TimeSeriesPoint[];
  volumeFeesByChain: TimeSeriesPoint[];
  volumeCreatedByDex: TimeSeriesPoint[];
  volumeFilledByDex: TimeSeriesPoint[];
  volumeFeesByDex: TimeSeriesPoint[];
  createdTable: TableRow[];
  filledTable: TableRow[];
}
