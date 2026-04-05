"use client";

import type { GuardianRow } from "@/lib/network-queries";

interface Props {
  guardians: GuardianRow[];
  chain?: "ethereum" | "polygon" | "both";
}

function fmtStake(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return v.toLocaleString();
}

export default function GuardianTable({ guardians, chain = "both" }: Props) {
  // Pick the right stake field and sort accordingly
  const rows = guardians
    .map((g) => ({
      ...g,
      displayStake:
        chain === "ethereum" ? g.ethStake
        : chain === "polygon" ? g.polygonStake
        : g.effectiveStake,
    }))
    .sort((a, b) => b.displayStake - a.displayStake);

  const stakeLabel =
    chain === "both" ? "Effective Stake (Combined)" : `Effective Stake (${chain === "ethereum" ? "Ethereum" : "Polygon"})`;

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 overflow-x-auto">
      <h3 className="text-sm font-medium text-gray-300 mb-3">
        Guardians ({guardians.length})
      </h3>
      <table className="w-full text-sm text-left">
        <thead className="text-gray-400 border-b border-gray-700">
          <tr>
            <th className="py-2 pr-4">#</th>
            <th className="py-2 pr-4">Name</th>
            <th className="py-2 pr-4 text-right">{stakeLabel}</th>
            <th className="py-2 pr-4 text-center">Networks</th>
            <th className="py-2 pr-4 text-center">Certified</th>
            <th className="py-2 text-center">Status</th>
          </tr>
        </thead>
        <tbody className="text-gray-200">
          {rows.map((g, i) => (
            <tr key={g.address} className="border-b border-gray-800">
              <td className="py-2 pr-4 text-gray-500">{i + 1}</td>
              <td className="py-2 pr-4">
                <div className="font-medium truncate max-w-[200px]">{g.name}</div>
                <div className="text-xs text-gray-500 font-mono">{g.address.slice(0, 10)}...</div>
              </td>
              <td className="py-2 pr-4 text-right font-medium">{fmtStake(g.displayStake)}</td>
              <td className="py-2 pr-4 text-center">
                <div className="flex gap-1 justify-center">
                  {g.networks.map((n) => (
                    <span key={n} className="text-xs bg-gray-700/50 text-gray-300 px-1.5 py-0.5 rounded">
                      {n === "Matic" ? "Polygon" : n}
                    </span>
                  ))}
                </div>
              </td>
              <td className="py-2 pr-4 text-center">
                {g.isCertified ? (
                  <span className="text-xs bg-green-600/20 text-green-300 px-2 py-0.5 rounded-full">Yes</span>
                ) : (
                  <span className="text-xs bg-gray-700/50 text-gray-500 px-2 py-0.5 rounded-full">No</span>
                )}
              </td>
              <td className="py-2 text-center">
                {g.inCommittee ? (
                  <span className="text-xs bg-indigo-600/20 text-indigo-300 px-2 py-0.5 rounded-full">Committee</span>
                ) : (
                  <span className="text-xs bg-yellow-600/20 text-yellow-300 px-2 py-0.5 rounded-full">Standby</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
