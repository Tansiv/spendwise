"use client";

import {
  PieChart,
  Pie,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { PieChart as PieChartIcon } from "lucide-react";
import type { CategoryBreakdown } from "@/types/analytics";
import {
  toChartNumber,
  formatAnalyticsCurrency,
} from "./analytics-formatters";

type CategoryBreakdownChartProps = {
  data: CategoryBreakdown[];
  currency: string;
};

const COLORS = [
  "#D46743",
  "#E89B5B",
  "#0E626B",
  "#BFE7EA",
  "#166534",
  "#22C55E",
  "#84CC16",
  "#155E75",
];

export default function CategoryBreakdownChart({
  data,
  currency,
}: CategoryBreakdownChartProps) {
  const totalExpenses = data.reduce(
    (sum, item) => sum + toChartNumber(item.total),
    0
  );

  const largest = data.reduce(
    (max, item) =>
      toChartNumber(item.total) > toChartNumber(max.total) ? item : max,
    data[0]
  );

  const hasData = totalExpenses > 0;

  if (!hasData) {
    return (
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6 shadow-sm">
        <div className="h-80 flex flex-col items-center justify-center text-center p-6 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-color)]">
          <PieChartIcon
            className="w-8 h-8 mx-auto mb-3 text-[var(--text-muted)]"
          />
          <p className="font-semibold text-[var(--text-primary)]">
            No expense data for this period
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Expense categories will appear here once added.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6 shadow-sm space-y-5">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-xl bg-[#D46743]/10 flex items-center justify-center text-[#D46743]">
          <PieChartIcon className="w-5 h-5" />
        </div>
        <h3 className="text-lg font-bold text-[var(--text-primary)]">
          Category Expense Breakdown
        </h3>
      </div>

      <div className="relative h-72 w-full pt-4">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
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
            <Pie
              data={data.map((item, index) => ({
                ...item,
                value: toChartNumber(item.total),
                color: COLORS[index % COLORS.length],
              }))}
              cx="50%"
              cy="50%"
              innerRadius={75}
              outerRadius={100}
              fill="#8884d8"
              dataKey="value"
              nameKey="category"
              labelLine={true}
              label={({ name, percent }) => (
                <text
                  textAnchor="middle"
                  alignmentBaseline="middle"
                  fill="var(--text-primary)"
                  fontSize={11}
                  fontWeight="600"
                  pointerEvents="none"
                >
                  {name}
                  {percent != null && ` ${(percent * 100).toFixed(0)}%`}
                </text>
              )}
              animationDuration={1200}
              animationEasing="ease-out"
            >
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={COLORS[index % COLORS.length]}
                  stroke="var(--bg-primary)"
                  strokeWidth={2}
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative flex flex-col items-center">
            <span className="text-[var(--text-primary)] font-extrabold text-sm leading-none">
              {formatAnalyticsCurrency(totalExpenses, currency)}
            </span>
            <span className="mt-0.5 text-[var(--text-muted)] text-xs uppercase tracking-wider font-semibold">
              Total Spent
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 pt-1">
        {data.map((entry, index) => {
          const percent =
            totalExpenses > 0
              ? (toChartNumber(entry.total) / totalExpenses) * 100
              : 0;
          return (
            <div
              key={entry.category}
              className="flex items-center gap-2.5 rounded-xl p-2.5 bg-[var(--bg-primary)] border border-[var(--border-subtle)] transition-all hover:border-[#D46743]/50 hover:shadow-sm hover:-translate-y-0.5"
            >
              <div
                className={`w-3 h-3 rounded-full ${COLORS[index % COLORS.length]} shrink-0`}
              />
              <div className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-[var(--text-primary)] truncate">
                  {entry.category}
                </span>
                <span className="block text-xs text-[var(--text-muted)]">
                  {percent.toFixed(1)}% of total
                </span>
              </div>
              <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                {formatAnalyticsCurrency(toChartNumber(entry.total), currency)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-2 pt-3 border-t border-[var(--border-color)] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-[#D46743]" />
          <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
            {data.length} categories
          </span>
        </div>
        <div className="text-right">
          <span className="block text-xs text-[var(--text-muted)]">Largest category</span>
          <span className="block text-sm font-bold text-[var(--text-primary)]">
            {largest.category}
          </span>
        </div>
      </div>
    </div>
  );
}
