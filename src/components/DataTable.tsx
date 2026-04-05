"use client";

import type { TableRow } from "@/lib/types";

interface Props {
  title: string;
  rows: TableRow[];
  showFees?: boolean;
  selectedDex?: string | null;
  onDexClick?: (dex: string | null) => void;
}

function fmtUsd(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(2)}`;
}

export default function DataTable({ title, rows, showFees = false, selectedDex, onDexClick }: Props) {
  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 overflow-x-auto">
      <h3 className="text-sm font-medium text-gray-300 mb-3">{title}</h3>
      <table className="w-full text-sm text-left">
        <thead className="text-gray-400 border-b border-gray-700">
          <tr>
            <th className="py-2 pr-4">DEX</th>
            <th className="py-2 pr-4">Chain</th>
            <th className="py-2 pr-4 text-right">Orders</th>
            <th className="py-2 pr-4 text-right">Volume</th>
            <th className="py-2 pr-4 text-right">Max Order</th>
            {showFees && <th className="py-2 pr-4 text-right">Fees</th>}
            {showFees && <th className="py-2 text-right">Max Fee</th>}
          </tr>
        </thead>
        <tbody className="text-gray-200">
          {rows.map((r) => (
            <tr
              key={r.dex}
              onClick={() => onDexClick?.(selectedDex === r.dex ? null : r.dex)}
              className={`border-b border-gray-800 cursor-pointer transition-colors ${
                selectedDex === r.dex
                  ? "bg-indigo-600/20 border-indigo-500/30"
                  : "hover:bg-gray-800/50"
              }`}
            >
              <td className="py-2 pr-4 font-medium">{r.dex}</td>
              <td className="py-2 pr-4">{r.chain}</td>
              <td className="py-2 pr-4 text-right">{r.count.toLocaleString()}</td>
              <td className="py-2 pr-4 text-right">{fmtUsd(r.volumeSum)}</td>
              <td className="py-2 pr-4 text-right">{fmtUsd(r.volumeMax)}</td>
              {showFees && <td className="py-2 pr-4 text-right">{fmtUsd(r.feeSum || 0)}</td>}
              {showFees && <td className="py-2 text-right">{fmtUsd(r.feeMax || 0)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
