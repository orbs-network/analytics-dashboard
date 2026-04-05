"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import KPICard from "@/components/KPICard";
import TimeSeriesChart from "@/components/TimeSeriesChart";
import EndpointTable from "@/components/EndpointTable";
import type { PerpDashboardData } from "@/lib/perp-queries";
import type { Period } from "@/lib/types";

const PERIODS: { label: string; value: Period }[] = [
  { label: "24H", value: "24h" },
  { label: "7D", value: "7d" },
  { label: "30D", value: "30d" },
  { label: "All", value: "all" },
];

const CHAINS: { label: string; value: string }[] = [
  { label: "All Chains", value: "all" },
  { label: "Base", value: "base" },
  { label: "BSC", value: "bsc" },
  { label: "Arbitrum", value: "arbitrum" },
  { label: "Bera", value: "bera" },
];

export default function PerpetualHubPage() {
  const [period, setPeriod] = useState<Period>("30d");
  const [chain, setChain] = useState("all");
  const [data, setData] = useState<PerpDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ period });
      if (chain !== "all") params.set("chain", chain);
      const res = await fetch(`/api/perpetual-hub?${params}`);
      if (!res.ok) throw new Error(await res.text());
      setData(await res.json());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to fetch");
    } finally {
      setLoading(false);
    }
  }, [period, chain]);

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
          <h1 className="text-2xl font-bold">Perpetual Hub</h1>
          <p className="text-gray-400 text-sm">On-chain perpetuals trading infrastructure</p>
        </div>
        <div className="flex gap-2">
          {/* Chain selector */}
          <div className="flex bg-gray-800 rounded-lg p-1">
            {CHAINS.map((c) => (
              <button
                key={c.value}
                onClick={() => setChain(c.value)}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                  chain === c.value
                    ? "bg-indigo-600 text-white"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                {c.label}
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
            <KPICard title="Total Volume" value={data.kpis.totalVolume} format="usd" />
            <KPICard title="Total Trades" value={data.kpis.totalTrades} />
            <KPICard title="Fee Revenue" value={data.kpis.totalFees} format="usd" />
            <KPICard title="Open Interest" value={data.kpis.openInterest} format="usd" />
            <KPICard title="Liquidations" value={data.kpis.totalLiquidations} />
            <KPICard title="Active Users" value={data.kpis.totalUsers} />
          </div>

          {/* DEX Table */}
          <div className="mb-8">
            <EndpointTable title="Volume by DEX" rows={data.endpointTable} />
          </div>

          {/* Charts */}
          <h2 className="text-lg font-semibold mb-4 text-gray-300">Activity Over Time</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
            <TimeSeriesChart title="Volume by DEX" data={data.volumeByEndpoint} format="usd" />
            <TimeSeriesChart title="Trades by DEX" data={data.tradesByEndpoint} />
            <TimeSeriesChart title="Active Users by DEX" data={data.usersByEndpoint} />
            <TimeSeriesChart title="Fees by DEX" data={data.feesByEndpoint} format="usd" />
            <TimeSeriesChart title="Open Interest by DEX" data={data.openInterestByEndpoint} format="usd" />
          </div>
        </>
      )}
    </div>
  );
}
