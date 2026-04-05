"use client";

import type { LHDexVolume } from "@/lib/lh-queries";

function fmtUsd(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

interface Props {
  data: LHDexVolume[];
  selectedDex: string;
  onDexClick: (dex: string) => void;
}

export default function LHDexTable({ data, selectedDex, onDexClick }: Props) {
  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-4">
      <h3 className="text-sm font-medium text-gray-300 mb-3">Volume by DEX</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-400 text-xs border-b border-gray-700">
              <th className="text-left py-2 pr-4">DEX</th>
              <th className="text-left py-2 pr-4">Chain</th>
              <th className="text-right py-2 pr-4">Volume</th>
              <th className="text-right py-2 pr-4">Fees</th>
              <th className="text-right py-2 pr-4">Trades</th>
              <th className="text-right py-2">Max Trade</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr
                key={row.dex}
                onClick={() => onDexClick(selectedDex === row.dex ? "" : row.dex)}
                className={`border-b border-gray-800 cursor-pointer transition-colors ${
                  selectedDex === row.dex
                    ? "bg-indigo-600/20"
                    : "hover:bg-gray-800/50"
                }`}
              >
                <td className="py-2 pr-4 font-medium">{row.dex}</td>
                <td className="py-2 pr-4 text-gray-400">{row.chain}</td>
                <td className="py-2 pr-4 text-right text-gray-300">{fmtUsd(row.volume)}</td>
                <td className="py-2 pr-4 text-right text-gray-300">{fmtUsd(row.fees)}</td>
                <td className="py-2 pr-4 text-right text-gray-400">{row.trades.toLocaleString()}</td>
                <td className="py-2 text-right text-gray-400">{fmtUsd(row.maxTrade)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selectedDex && (
        <p className="text-xs text-gray-500 mt-2">
          Filtered to {selectedDex}. Click again to clear.
        </p>
      )}
    </div>
  );
}
