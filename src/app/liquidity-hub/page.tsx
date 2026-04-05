"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import KPICard from "@/components/KPICard";
import DailyChart from "@/components/DailyChart";
import LHDexTable from "@/components/LHDexTable";
import type { LHDashboardData, LHDex } from "@/lib/lh-queries";
import type { Period } from "@/lib/types";

const PERIODS: { label: string; value: Period }[] = [
  { label: "24h", value: "24h" },
  { label: "7d", value: "7d" },
  { label: "30d", value: "30d" },
  { label: "All", value: "all" },
];

export default function LiquidityHubPage() {
  const [dex, setDex] = useState("");
  const [period, setPeriod] = useState<Period>("all");
  const [data, setData] = useState<LHDashboardData | null>(null);
  const [tabs, setTabs] = useState<LHDex[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // First load: fetch "all" to discover available DEXes for tabs
  useEffect(() => {
    fetch("/api/liquidity-hub")
      .then((r) => r.json())
      .then((d: LHDashboardData) => {
        setTabs(d.availableDexes);
      })
      .catch(() => {});
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = dex ? `?dex=${encodeURIComponent(dex)}` : "";
      const res = await fetch(`/api/liquidity-hub${params}`);
      if (!res.ok) throw new Error(await res.text());
      setData(await res.json());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to fetch");
    } finally {
      setLoading(false);
    }
  }, [dex]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const periodKpis = data
    ? {
        volume:
          period === "24h" ? data.kpis.volume24h
          : period === "7d" ? data.kpis.volume7d
          : period === "30d" ? data.kpis.volume30d
          : data.kpis.totalVolume,
        fees:
          period === "24h" ? data.kpis.fees24h
          : period === "7d" ? data.kpis.fees7d
          : period === "30d" ? data.kpis.fees30d
          : data.kpis.totalFees,
      }
    : null;

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link href="/" className="text-sm text-indigo-400 hover:text-indigo-300 mb-2 inline-block">
            &larr; Back to Dashboard
          </Link>
          <h1 className="text-2xl font-bold">Liquidity Hub</h1>
          <p className="text-gray-400 text-sm">Aggregated liquidity routing — optimal execution across sources</p>
        </div>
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

      {/* DEX Tabs */}
      <div className="flex gap-2 mb-8 flex-wrap">
        <button
          onClick={() => setDex("")}
          className={`px-4 py-2 text-sm rounded-lg border transition-colors ${
            dex === ""
              ? "bg-indigo-600/20 border-indigo-500 text-indigo-300"
              : "bg-gray-900 border-gray-700 text-gray-400 hover:text-white hover:border-gray-500"
          }`}
        >
          All
        </button>
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setDex(t.key)}
            className={`px-4 py-2 text-sm rounded-lg border transition-colors ${
              dex === t.key
                ? "bg-indigo-600/20 border-indigo-500 text-indigo-300"
                : "bg-gray-900 border-gray-700 text-gray-400 hover:text-white hover:border-gray-500"
            }`}
          >
            {t.label} <span className="text-gray-500 ml-1">({t.chain})</span>
          </button>
        ))}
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
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <KPICard title="Total Volume" value={periodKpis!.volume} format="usd" />
            <KPICard title="Total Fees" value={periodKpis!.fees} format="usd" />
            <KPICard title="Total Trades" value={data.kpis.totalTrades} />
            <KPICard title="Volume (24h)" value={data.kpis.volume24h} format="usd" />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <DailyChart title="Daily Volume" data={data.volumeTimeSeries} period={period} />
            <DailyChart title="Daily Fees" data={data.feesTimeSeries} period={period} />
          </div>

          {/* DEX Breakdown Table (only on "All" tab) */}
          {!dex && (
            <LHDexTable
              data={data.volumeByDex}
              selectedDex=""
              onDexClick={setDex}
            />
          )}
        </>
      )}
    </div>
  );
}
