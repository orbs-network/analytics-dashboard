"use client";

interface KPICardProps {
  title: string;
  value: number;
  format?: "number" | "usd";
}

function formatValue(value: number, format: "number" | "usd"): string {
  if (format === "usd") {
    if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
    if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
    return `$${value.toFixed(2)}`;
  }
  return value.toLocaleString();
}

export default function KPICard({ title, value, format = "number" }: KPICardProps) {
  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-6">
      <p className="text-sm text-gray-400 mb-1">{title}</p>
      <p className="text-2xl font-bold text-white">{formatValue(value, format)}</p>
    </div>
  );
}
