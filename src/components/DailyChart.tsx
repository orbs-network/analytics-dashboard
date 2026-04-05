"use client";

import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import type { LHTimeSeriesPoint } from "@/lib/lh-queries";
import type { Period } from "@/lib/types";

interface Props {
  title: string;
  data: LHTimeSeriesPoint[];
  period: Period;
}

function filterByPeriod(data: LHTimeSeriesPoint[], period: Period): LHTimeSeriesPoint[] {
  if (period === "all") return data;
  const days = period === "24h" ? 1 : period === "7d" ? 7 : 30;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffStr = cutoff.toISOString().split("T")[0];
  return data.filter((d) => d.date >= cutoffStr);
}

function fmtUsd(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  return `$${v.toFixed(0)}`;
}

export default function DailyChart({ title, data, period }: Props) {
  const filtered = filterByPeriod(data, period);

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-4">
      <h3 className="text-sm font-medium text-gray-300 mb-3">{title}</h3>
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={filtered}>
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: "#9ca3af" }}
            tickFormatter={(v) => new Date(v).toLocaleDateString("en", { month: "short", day: "numeric" })}
          />
          <YAxis
            yAxisId="daily"
            tick={{ fontSize: 10, fill: "#9ca3af" }}
            tickFormatter={fmtUsd}
            width={65}
          />
          <YAxis
            yAxisId="cumulative"
            orientation="right"
            tick={{ fontSize: 10, fill: "#9ca3af" }}
            tickFormatter={fmtUsd}
            width={65}
          />
          <Tooltip
            contentStyle={{ backgroundColor: "#1f2937", border: "1px solid #374151", borderRadius: 8 }}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={(v: any, name: any) => [fmtUsd(v), name]}
            labelFormatter={(v) => new Date(v).toLocaleDateString()}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar
            yAxisId="daily"
            dataKey="daily"
            name="Daily"
            fill="#6366f1"
            fillOpacity={0.7}
            radius={[2, 2, 0, 0]}
          />
          <Line
            yAxisId="cumulative"
            dataKey="cumulative"
            name="Cumulative"
            stroke="#22d3ee"
            strokeWidth={2}
            dot={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
