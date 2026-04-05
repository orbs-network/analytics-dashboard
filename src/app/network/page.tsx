"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import KPICard from "@/components/KPICard";
import GuardianTable from "@/components/GuardianTable";
import type { NetworkDashboardData, ChainKPIs } from "@/lib/network-queries";

type NetworkTab = "both" | "ethereum" | "polygon";

const TABS: { label: string; value: NetworkTab }[] = [
  { label: "Both", value: "both" },
  { label: "Ethereum", value: "ethereum" },
  { label: "Polygon", value: "polygon" },
];

export default function NetworkPage() {
  const [tab, setTab] = useState<NetworkTab>("both");
  const [data, setData] = useState<NetworkDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/network");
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

  const kpis: ChainKPIs | null = data
    ? tab === "ethereum" ? data.ethereum
    : tab === "polygon" ? data.polygon
    : data.combined
    : null;

  const filteredGuardians = data?.guardians.filter((g) => {
    if (tab === "ethereum") return g.networks.includes("Ethereum");
    if (tab === "polygon") return g.networks.includes("Matic");
    return true;
  }) || [];

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <Link href="/" className="text-sm text-indigo-400 hover:text-indigo-300 mb-2 inline-block">
            &larr; Back to Dashboard
          </Link>
          <h1 className="text-2xl font-bold">Network / L3</h1>
          <p className="text-gray-400 text-sm">ORBS staking, guardians, and committee status</p>
        </div>
        <div className="flex bg-gray-800 rounded-lg p-1">
          {TABS.map((t) => (
            <button
              key={t.value}
              onClick={() => setTab(t.value)}
              className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                tab === t.value
                  ? "bg-indigo-600 text-white"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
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

      {kpis && !loading && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-8">
            <KPICard title="Total Staked" value={kpis.totalStaked} />
            <KPICard title="Delegated Stake" value={kpis.totalDelegatedStake} />
            <KPICard title="Active Stakers" value={kpis.activeStakers} />
            <KPICard title="Committee Size" value={kpis.committeeSize} />
            <KPICard title="Certified Committee" value={kpis.certifiedCommitteeSize} />
            <KPICard title="Standby Nodes" value={kpis.standbyCount} />
            <KPICard title="Total Registered" value={kpis.totalRegistered} />
          </div>

          {/* Guardian Table */}
          <GuardianTable guardians={filteredGuardians} chain={tab} />
        </>
      )}
    </div>
  );
}
