"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import KPICard from "@/components/KPICard";
import TimeSeriesChart from "@/components/TimeSeriesChart";
import DataTable from "@/components/DataTable";
import type { TwapDashboardData, Period, OrderType } from "@/lib/types";

const PERIODS: { label: string; value: Period }[] = [
  { label: "24H", value: "24h" },
  { label: "7D", value: "7d" },
  { label: "30D", value: "30d" },
  { label: "All", value: "all" },
];

const ORDER_TYPES: { label: string; value: OrderType | "all" }[] = [
  { label: "All Orders", value: "all" },
  { label: "dTWAP", value: "dTWAP" },
  { label: "dLIMIT", value: "dLIMIT" },
];

export default function TwapPage() {
  const [period, setPeriod] = useState<Period>("30d");
  const [orderType, setOrderType] = useState<OrderType | "all">("all");
  const [dex, setDex] = useState<string | null>(null);
  const [data, setData] = useState<TwapDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ period });
      if (orderType !== "all") params.set("orderType", orderType);
      if (dex) params.set("dex", dex);
      const res = await fetch(`/api/twap?${params}`);
      if (!res.ok) throw new Error(await res.text());
      setData(await res.json());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to fetch");
    } finally {
      setLoading(false);
    }
  }, [period, orderType, dex]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <Link href="/" className="text-sm text-indigo-400 hover:text-indigo-300 mb-2 inline-block">
            &larr; Back to Dashboard
          </Link>
          <h1 className="text-2xl font-bold">Orbs Advanced Orders</h1>
          <p className="text-gray-400 text-sm">dTWAP / dLIMIT Analytics Dashboard</p>
        </div>
        <div className="flex gap-2">
          {/* Order type selector */}
          <div className="flex bg-gray-800 rounded-lg p-1">
            {ORDER_TYPES.map((ot) => (
              <button
                key={ot.value}
                onClick={() => setOrderType(ot.value)}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                  orderType === ot.value
                    ? "bg-indigo-600 text-white"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {ot.label}
              </button>
            ))}
          </div>
          {/* Period selector */}
          <div className="flex bg-gray-800 rounded-lg p-1">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value)}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                  period === p.value
                    ? "bg-indigo-600 text-white"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active DEX filter */}
      {dex && (
        <div className="flex items-center gap-2 mb-4">
          <span className="text-sm text-gray-400">Filtered by DEX:</span>
          <button
            onClick={() => setDex(null)}
            className="inline-flex items-center gap-1.5 bg-indigo-600/20 border border-indigo-500/30 text-indigo-300 px-3 py-1 rounded-full text-sm hover:bg-indigo-600/30 transition-colors"
          >
            {dex}
            <span className="text-indigo-400">&times;</span>
          </button>
        </div>
      )}

      {/* Loading / Error */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" />
        </div>
      )}
      {error && (
        <div className="bg-red-900/50 border border-red-700 rounded-lg p-4 mb-6">
          <p className="text-red-300 text-sm">{error}</p>
        </div>
      )}

      {data && !loading && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
            <KPICard title="Total Created" value={data.kpis.totalCreated} />
            <KPICard title="Total Filled" value={data.kpis.totalFilled} />
            <KPICard title="Total Cancelled" value={data.kpis.totalCancelled} />
            <KPICard title="Volume Created" value={data.kpis.volumeCreated} format="usd" />
            <KPICard title="Volume Filled" value={data.kpis.volumeFilled} format="usd" />
            <KPICard title="Fees" value={data.kpis.volumeFees} format="usd" />
          </div>

          {/* Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
            <DataTable title="Created Orders by DEX" rows={data.createdTable} selectedDex={dex} onDexClick={setDex} />
            <DataTable title="Filled Orders by DEX" rows={data.filledTable} showFees selectedDex={dex} onDexClick={setDex} />
          </div>

          {/* Order Count Charts */}
          <h2 className="text-lg font-semibold mb-4 text-gray-300">Order Counts</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
            <TimeSeriesChart title="Created by Chain" data={data.createdByChain} />
            <TimeSeriesChart title="Filled by Chain" data={data.filledByChain} />
            <TimeSeriesChart title="Cancelled by Chain" data={data.cancelledByChain} />
            <TimeSeriesChart title="Created by DEX" data={data.createdByDex} />
            <TimeSeriesChart title="Filled by DEX" data={data.filledByDex} />
            <TimeSeriesChart title="Cancelled by DEX" data={data.cancelledByDex} />
          </div>

          {/* Volume Charts */}
          <h2 className="text-lg font-semibold mb-4 text-gray-300">Volume (USD)</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
            <TimeSeriesChart title="Volume Created by Chain" data={data.volumeCreatedByChain} format="usd" />
            <TimeSeriesChart title="Volume Filled by Chain" data={data.volumeFilledByChain} format="usd" />
            <TimeSeriesChart title="Fees by Chain" data={data.volumeFeesByChain} format="usd" />
            <TimeSeriesChart title="Volume Created by DEX" data={data.volumeCreatedByDex} format="usd" />
            <TimeSeriesChart title="Volume Filled by DEX" data={data.volumeFilledByDex} format="usd" />
            <TimeSeriesChart title="Fees by DEX" data={data.volumeFeesByDex} format="usd" />
          </div>
        </>
      )}
    </div>
  );
}
