"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import type { TimeSeriesPoint } from "@/lib/types";

const COLORS = [
  "#6366f1", "#22d3ee", "#f59e0b", "#10b981", "#ef4444",
  "#8b5cf6", "#ec4899", "#14b8a6", "#f97316", "#64748b",
];

interface Props {
  title: string;
  data: TimeSeriesPoint[];
  format?: "number" | "usd";
}

export default function TimeSeriesChart({ title, data, format = "number" }: Props) {
  // Pivot: group → columns, timestamp → rows
  const groups = [...new Set(data.map((d) => d.group))];
  const byTimestamp = new Map<string, Record<string, number>>();
  for (const pt of data) {
    if (!byTimestamp.has(pt.timestamp)) byTimestamp.set(pt.timestamp, {});
    byTimestamp.get(pt.timestamp)![pt.group] = pt.value;
  }
  const chartData = [...byTimestamp.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([ts, vals]) => ({ timestamp: ts, ...vals }));

  const formatTick = (v: number) => {
    if (format === "usd") {
      if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
      if (v >= 1_000) return `$${(v / 1_000).toFixed(0)}K`;
      return `$${v}`;
    }
    return v.toLocaleString();
  };

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-4">
      <h3 className="text-sm font-medium text-gray-300 mb-3">{title}</h3>
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={chartData}>
          <XAxis
            dataKey="timestamp"
            tick={{ fontSize: 10, fill: "#9ca3af" }}
            tickFormatter={(v) => new Date(v).toLocaleDateString("en", { month: "short", day: "numeric" })}
          />
          <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} tickFormatter={formatTick} width={60} />
          <Tooltip
            contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: 8 }}
            labelFormatter={(v) => new Date(v).toLocaleDateString()}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(v: any) => [formatTick(Number(v))]}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          {groups.map((g, i) => (
            <Area
              key={g}
              type="monotone"
              dataKey={g}
              stackId="1"
              stroke={COLORS[i % COLORS.length]}
              fill={COLORS[i % COLORS.length]}
              fillOpacity={0.3}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
