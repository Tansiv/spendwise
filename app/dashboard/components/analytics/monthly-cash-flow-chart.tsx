"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import type { MonthlyCashFlow } from "@/types/analytics";
import {
  toChartNumber,
  formatAnalyticsCurrency,
  formatMonthLabel,
} from "./analytics-formatters";
import { CalendarRange } from "lucide-react";

type MonthlyCashFlowChartProps = {
  data: MonthlyCashFlow[];
  currency: string;
};

export default function MonthlyCashFlowChart({
  data,
  currency,
}: MonthlyCashFlowChartProps) {
  const hasData = data.some(
    (item) => toChartNumber(item.income) > 0 || toChartNumber(item.expenses) > 0
  );

  if (!hasData) {
    return (
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-[var(--text-primary)]">
            Monthly Cash Flow
          </h3>
          <CalendarRange className="w-5 h-5 text-[var(--text-secondary)]" />
        </div>
        <div className="h-64 flex flex-col items-center justify-center text-center p-6 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-color)]">
          <p className="font-semibold text-[var(--text-primary)]">
            No cash flow data for this period
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Income and expense records will appear here once added.
          </p>
        </div>
      </div>
    );
  }

  const chartData = data.map((item) => ({
    ...item,
    formattedMonth: formatMonthLabel(item.month),
    incomeNum: toChartNumber(item.income),
    expensesNum: toChartNumber(item.expenses),
    netNum: toChartNumber(item.netCashFlow),
  }));

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-[var(--text-primary)]">
            Monthly Cash Flow
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Compare income and expenses month over month
          </p>
        </div>
        <CalendarRange className="w-5 h-5 text-[var(--text-secondary)]" />
      </div>

      <div className="h-72 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border-color)"
              vertical={false}
            />
            <XAxis
              dataKey="formattedMonth"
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
                formatAnalyticsCurrency(toChartNumber(String(val)) as number, currency)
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
            <Legend
              formatter={(value) => (
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {value === "incomeNum" ? "Income" : "Expenses"}
                </span>
              )}
            />
            <Bar
              dataKey="incomeNum"
              name="incomeNum"
              fill="#22C55E"
              radius={[6, 6, 0, 0]}
              maxBarSize={40}
            />
            <Bar
              dataKey="expensesNum"
              name="expensesNum"
              fill="#D46743"
              radius={[6, 6, 0, 0]}
              maxBarSize={40}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
