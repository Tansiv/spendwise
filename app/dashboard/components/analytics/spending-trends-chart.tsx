"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Activity } from "lucide-react";
import type { SpendingTrend } from "@/types/analytics";
import {
  toChartNumber,
  formatAnalyticsCurrency,
  formatTrendDate,
} from "./analytics-formatters";

type SpendingTrendsChartProps = {
  data: SpendingTrend[];
  currency: string;
};

export default function SpendingTrendsChart({
  data,
  currency,
}: SpendingTrendsChartProps) {
  const values = data.map((item) => toChartNumber(item.expenses));
  const total = values.reduce((sum, v) => sum + v, 0);
  const average = values.length > 0 ? total / values.length : 0;
  const maxValue = Math.max(...values);
  const minValue = Math.min(...values);
  const maxDay = data[values.indexOf(maxValue)]?.date;

  const hasData = data.some((item) => toChartNumber(item.expenses) > 0);

  if (!hasData) {
    return (
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6 shadow-sm">
        <div className="h-80 flex flex-col items-center justify-center text-center p-6 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-color)]">
          <Activity className="w-8 h-8 mx-auto mb-3 text-[var(--text-muted)]" />
          <p className="font-semibold text-[var(--text-primary)]">
            No spending data for this period
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Spending trends will appear here once transactions are recorded.
          </p>
        </div>
      </div>
    );
  }

  const isTrendingUp = values.length > 1 && values[values.length - 1] > values[values.length - 2];

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6 shadow-sm space-y-5">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-xl bg-[#D46743]/10 flex items-center justify-center text-[#D46743]">
          <Activity className="w-5 h-5" />
        </div>
        <h3 className="text-lg font-bold text-[var(--text-primary)]">
          Spending Trends
        </h3>
      </div>

      <div className="h-64 w-full pt-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="color-spending" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#D46743" stopOpacity={0.8} />
                <stop offset="95%" stopColor="#D46743" stopOpacity={0.1} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border-color)"
              vertical={false}
            />
            <XAxis
              dataKey="date"
              tickFormatter={(value) => formatTrendDate(String(value))}
              stroke="var(--text-secondary)"
              fontSize={12}
              tickLine={false}
            />
            <YAxis
              stroke="var(--text-secondary)"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              tickFormatter={(val) =>
                formatAnalyticsCurrency(toChartNumber(String(val)), currency)
              }
            />
            <Tooltip
              formatter={(value?: unknown) => [
                formatAnalyticsCurrency(toChartNumber(String(value ?? 0)), currency),
                "",
              ]}
              contentStyle={{
                backgroundColor: "var(--card-bg)",
                borderColor: "var(--border-color)",
                borderRadius: "1rem",
                color: "var(--text-primary)",
                boxShadow: "var(--card-shadow)",
              }}
            />
            <Area
              type="monotone"
              dataKey="expenses"
              stroke="#D46743"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#color-spending)"
              dot={{ fill: "#D46743", stroke: "#D46743", strokeWidth: 2 }}
              activeDot={{ r: 6, fill: "#D46743", stroke: "#FFFFFF", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-1">
        <TrendStat label="Total" value={formatAnalyticsCurrency(total, currency)} />
        <TrendStat label="Average" value={formatAnalyticsCurrency(average, currency)} />
        <TrendStat label="Highest" value={formatAnalyticsCurrency(maxValue, currency)} />
        <TrendStat label="Lowest" value={formatAnalyticsCurrency(minValue, currency)} />
      </div>

      <div className="mt-2 pt-3 border-t border-[var(--border-color)] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${isTrendingUp ? "#166534" : "#D46743"}`}
          />
          <span
            className={`text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider ${isTrendingUp ? "text-emerald-600 dark:text-emerald-400" : "text-[#D46743]"}`}
          >
            {isTrendingUp ? "Trending up vs last period" : "Trending down vs last period"}
          </span>
        </div>
        <div className="text-right">
          <span className="block text-xs text-[var(--text-muted)]">Peak day</span>
          <span className="block text-sm font-bold text-[var(--text-primary)]">
            {formatTrendDate(String(maxDay ?? ""))}
          </span>
        </div>
      </div>
    </div>
  );
}

function TrendStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl p-2.5 bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
      <span className="block text-xs text-[var(--text-muted)] uppercase tracking-wider font-semibold">
        {label}
      </span>
      <span className="block text-sm font-semibold tabular-nums text-[var(--text-primary)]">
        {value}
      </span>
    </div>
  );
}
