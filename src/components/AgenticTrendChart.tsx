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
import type { AgenticDailyPoint } from "@/lib/agentic-queries";

interface Props {
  data: AgenticDailyPoint[];
}

export default function AgenticTrendChart({ data }: Props) {
  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-4">
      <h3 className="text-sm font-medium text-gray-300 mb-3">Daily Trend</h3>
      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart data={data}>
          <XAxis
            dataKey="date"
            tick={{ fontSize: 10, fill: "#9ca3af" }}
            tickFormatter={(v) =>
              new Date(v).toLocaleDateString("en", { month: "short", day: "numeric" })
            }
          />
          <YAxis
            yAxisId="orders"
            tick={{ fontSize: 10, fill: "#9ca3af" }}
            width={40}
          />
          <YAxis
            yAxisId="wallets"
            orientation="right"
            tick={{ fontSize: 10, fill: "#9ca3af" }}
            width={40}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#1f2937",
              border: "1px solid #374151",
              borderRadius: 8,
            }}
            labelFormatter={(v) => new Date(v).toLocaleDateString()}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar
            yAxisId="orders"
            dataKey="orders"
            name="Orders"
            fill="#6366f1"
            fillOpacity={0.7}
            radius={[2, 2, 0, 0]}
          />
          <Bar
            yAxisId="orders"
            dataKey="completed"
            name="Completed"
            fill="#22c55e"
            fillOpacity={0.7}
            radius={[2, 2, 0, 0]}
          />
          <Line
            yAxisId="wallets"
            dataKey="wallets"
            name="Unique Wallets"
            stroke="#f59e0b"
            strokeWidth={2}
            dot={{ r: 3 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
