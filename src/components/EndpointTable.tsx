"use client";

import type { PerpEndpointRow } from "@/lib/perp-queries";

interface Props {
  title: string;
  rows: PerpEndpointRow[];
}

function fmtUsd(v: number): string {
  if (v >= 1_000_000_000) return `$${(v / 1_000_000_000).toFixed(2)}B`;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(2)}`;
}

export default function EndpointTable({ title, rows }: Props) {
  const sorted = [...rows].sort((a, b) => b.volume - a.volume);

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 overflow-x-auto">
      <h3 className="text-sm font-medium text-gray-300 mb-3">{title}</h3>
      <table className="w-full text-sm text-left">
        <thead className="text-gray-400 border-b border-gray-700">
          <tr>
            <th className="py-2 pr-4">DEX</th>
            <th className="py-2 pr-4 text-right">Volume</th>
            <th className="py-2 pr-4 text-right">Trades</th>
            <th className="py-2 text-right">Fees</th>
          </tr>
        </thead>
        <tbody className="text-gray-200">
          {sorted.map((r) => (
            <tr key={r.endpoint} className="border-b border-gray-800">
              <td className="py-2 pr-4 font-medium">{r.endpoint}</td>
              <td className="py-2 pr-4 text-right">{fmtUsd(r.volume)}</td>
              <td className="py-2 pr-4 text-right">{r.trades.toLocaleString()}</td>
              <td className="py-2 text-right">{fmtUsd(r.fees)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
