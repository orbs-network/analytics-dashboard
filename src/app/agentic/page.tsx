"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import KPICard from "@/components/KPICard";
import AgenticTrendChart from "@/components/AgenticTrendChart";
import AgenticFilterBar from "@/components/AgenticFilterBar";
import type { AgenticDashboardData, AgenticOrder } from "@/lib/agentic-queries";
import { type FilterState, emptyFilter, applyFilters, computeFilteredKPIs } from "@/lib/agentic-filters";

function fmtUsd(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(2)}`;
}

function shortenAddr(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

function statusBadge(order: AgenticOrder) {
  if (order.orderStatus === "completed" && order.finalState === "SUCCEEDED") {
    return <span className="text-xs bg-green-600/20 text-green-300 px-2 py-0.5 rounded-full">Succeeded</span>;
  }
  if (order.orderStatus === "completed") {
    return <span className="text-xs bg-yellow-600/20 text-yellow-300 px-2 py-0.5 rounded-full">Completed</span>;
  }
  if (order.finalState === "PROCESSING" || order.finalState === "TAKEN") {
    return <span className="text-xs bg-blue-600/20 text-blue-300 px-2 py-0.5 rounded-full">{order.finalState}</span>;
  }
  return <span className="text-xs bg-gray-700/50 text-gray-400 px-2 py-0.5 rounded-full">{order.finalState || order.orderStatus || "Unknown"}</span>;
}

export default function AgenticPage() {
  const [data, setData] = useState<AgenticDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterState>(emptyFilter());

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/agentic");
      if (!res.ok) throw new Error(await res.text());
      setData(await res.json());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to fetch");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredOrders = useMemo(
    () => (data ? applyFilters(data.orders, filter) : []),
    [data, filter],
  );

  const isFiltered = filter.rules.some((r) => r.value.trim() !== "");

  const kpis = useMemo(
    () => (data ? (isFiltered ? computeFilteredKPIs(filteredOrders, data.kpis) : data.kpis) : null),
    [data, filteredOrders, isFiltered],
  );

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      {/* Header */}
      <div className="mb-8">
        <Link href="/" className="text-sm text-indigo-400 hover:text-indigo-300 mb-2 inline-block">
          &larr; Back to Dashboard
        </Link>
        <h1 className="text-2xl font-bold">Orbs Agentic</h1>
        <p className="text-gray-400 text-sm">DeFi agent execution layer</p>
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
          {/* Filter Bar */}
          <AgenticFilterBar
            filter={filter}
            onFilterChange={setFilter}
            orders={data.orders}
          />

          {/* KPI Cards */}
          {kpis && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
              <KPICard title="Total Orders" value={kpis.totalOrders} />
              <KPICard title="Completed" value={kpis.completedOrders} />
              <KPICard title="Pending" value={kpis.pendingOrders} />
              <KPICard title="Total Volume" value={kpis.totalVolumeUSD} format="usd" />
              <KPICard title="Unique Wallets" value={kpis.uniqueWallets} />
              <KPICard title="Total Events" value={kpis.totalEvents} />
            </div>
          )}

          {/* Daily Trend Chart */}
          <div className="mb-6">
            <AgenticTrendChart data={data.dailyTrend} />
          </div>

          {/* Orders Table */}
          <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 overflow-x-auto">
            <h3 className="text-sm font-medium text-gray-300 mb-3">
              Orders ({filteredOrders.length}{isFiltered ? ` of ${data.orders.length}` : ""})
            </h3>
            <table className="w-full text-sm text-left">
              <thead className="text-gray-400 text-xs border-b border-gray-700">
                <tr>
                  <th className="py-2 pr-4">Order</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Chain</th>
                  <th className="py-2 pr-4 text-right">Volume</th>
                  <th className="py-2 pr-4 text-center">Chunks</th>
                  <th className="py-2 pr-4">Tokens</th>
                  <th className="py-2 pr-4 text-center">Status</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody className="text-gray-200">
                {filteredOrders.map((o) => (
                  <tr key={o.orderHash} className="border-b border-gray-800 hover:bg-gray-800/50">
                    <td className="py-2 pr-4">
                      <span className="font-mono text-xs text-gray-400">{o.orderHash.slice(0, 10)}...</span>
                    </td>
                    <td className="py-2 pr-4 text-xs">{o.orderType}</td>
                    <td className="py-2 pr-4">
                      <span className="text-xs bg-gray-700/50 text-gray-300 px-1.5 py-0.5 rounded">
                        {o.chainName}
                      </span>
                    </td>
                    <td className="py-2 pr-4 text-right font-medium">
                      {o.totalUSD > 0 ? fmtUsd(o.totalUSD) : "—"}
                    </td>
                    <td className="py-2 pr-4 text-center text-gray-400">
                      {o.chunksCompleted}/{o.chunksTotal}
                    </td>
                    <td className="py-2 pr-4">
                      {o.inputToken && o.outputToken ? (
                        <span className="text-xs text-gray-400">
                          {shortenAddr(o.inputToken)} → {shortenAddr(o.outputToken)}
                        </span>
                      ) : "—"}
                    </td>
                    <td className="py-2 pr-4 text-center">{statusBadge(o)}</td>
                    <td className="py-2 text-xs text-gray-400">
                      {new Date(o.timestamp).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
                {filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-gray-500">
                      {isFiltered ? "No orders match the current filters" : "No orders found"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
