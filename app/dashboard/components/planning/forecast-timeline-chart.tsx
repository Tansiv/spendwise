"use client";

import {
  Line,
  LineChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from "recharts";
import { formatMoney } from "@/lib/financial/format-money";
import type { FinancialPlanningData, ForecastTimelineEntry } from "@/types/planning";

type ForecastTimelineChartProps = {
  data: FinancialPlanningData;
  currency: string;
};

type ChartDataPoint = {
  date: string;
  income: number;
  expenses: number;
  projectedCumulativeNetCashFlow: number;
  exact: ForecastTimelineEntry;
};

const DECIMAL_PATTERN = /^-?\d+\.\d{2}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const axisCurrencyFormatter = (currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 });

function isValidDateOnly(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function toChartNumber(value: string): number | null {
  if (!DECIMAL_PATTERN.test(value)) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function formatDate(value: string, options: Intl.DateTimeFormatOptions): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: "UTC" }).format(date);
}

function ForecastTooltip({ active, payload, label, currency }: {
  active?: boolean;
  payload?: Array<{ payload?: ChartDataPoint; name?: string }>;
  label?: string;
  currency: string;
}) {
  if (!active || !payload?.length || !label) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-lg border border-[var(--border-color)] bg-[var(--card-bg)] p-3 shadow-lg">
      <p className="mb-2 font-semibold text-[var(--text-primary)]">{formatDate(label, { dateStyle: "full" })}</p>
      <ul className="space-y-1 text-sm text-[var(--text-secondary)]">
        <li>Projected income: {formatMoney(point.exact.projectedIncome, currency)}</li>
        <li>Projected expenses: {formatMoney(point.exact.projectedExpenses, currency)}</li>
        <li>Projected cumulative net cash flow: {formatMoney(point.exact.projectedCumulativeNetCashFlow, currency)}</li>
      </ul>
    </div>
  );
}

export default function ForecastTimelineChart({ data, currency }: ForecastTimelineChartProps) {
  let chartData: ChartDataPoint[] = [];
  let invalidData = false;

  try {
    chartData = [...data.timeline]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((entry) => {
        if (!isValidDateOnly(entry.date)) throw new Error("Invalid forecast date.");
        const income = toChartNumber(entry.projectedIncome);
        const expenses = toChartNumber(entry.projectedExpenses);
        const cumulative = toChartNumber(entry.projectedCumulativeNetCashFlow);
        if (income === null || expenses === null || cumulative === null) {
          throw new Error("Invalid forecast amount.");
        }
        return {
          date: entry.date,
          income,
          expenses,
          projectedCumulativeNetCashFlow: cumulative,
          exact: entry,
        };
      });
  } catch {
    invalidData = true;
  }

  const hasActivity = chartData.some((point) =>
    point.exact.projectedIncome !== "0.00" ||
    point.exact.projectedExpenses !== "0.00" ||
    point.exact.projectedCumulativeNetCashFlow !== "0.00"
  );
  const title = `Projected cash flow over ${data.range} days`;

  return (
    <section
      className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-4 sm:p-6"
      aria-labelledby="forecast-timeline-title"
    >
      <h3 id="forecast-timeline-title" className="mb-4 text-sm font-semibold text-[var(--text-primary)]">
        {title}
      </h3>

      {invalidData ? (
        <p role="status" className="py-8 text-center text-sm text-[var(--text-secondary)]">
          Forecast chart data is unavailable because one or more values are invalid.
        </p>
      ) : chartData.length === 0 || !hasActivity ? (
        <p role="status" className="py-8 text-center text-sm text-[var(--text-secondary)]">
          {chartData.length === 0 ? "No forecast timeline is available for this range." : "No projected cash flow activity in this range."}
        </p>
      ) : (
        <>
          <p className="mb-3 text-xs text-[var(--text-secondary)]">
            Projections from scheduled activity; outcomes are not guaranteed and do not represent an account balance.
          </p>
          <div className="h-72 min-w-0 w-full" role="img" aria-label={`${title}. Lines show projected income, projected expenses, and projected cumulative net cash flow.`}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 8, left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  minTickGap={24}
                  tickFormatter={(value: string) => formatDate(value, { month: "short", day: "numeric" })}
                  tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
                />
                <YAxis
                  tickFormatter={(value: number) => axisCurrencyFormatter(currency).format(Number(value))}
                  width={88}
                  tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
                />
                <Tooltip content={<ForecastTooltip currency={currency} />} />
                <Legend />
                <ReferenceLine y={0} stroke="#9CA3AF" strokeDasharray="3 3" />
                <Line
                  type="linear"
                  dataKey="projectedCumulativeNetCashFlow"
                  stroke="#0E626B"
                  strokeWidth={2.5}
                  name="Projected cumulative net cash flow"
                  dot={false}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="linear"
                  dataKey="income"
                  stroke="#16803C"
                  strokeWidth={2}
                  strokeDasharray="6 3"
                  name="Projected income"
                  dot={false}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="linear"
                  dataKey="expenses"
                  stroke="#B5472B"
                  strokeWidth={2}
                  strokeDasharray="2 3"
                  name="Projected expenses"
                  dot={false}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <details className="mt-4 text-sm">
            <summary className="w-fit cursor-pointer rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
              View exact daily forecast values
            </summary>
            <div className="mt-3 max-h-72 overflow-auto rounded-lg border border-[var(--border-color)]">
              <table className="w-full min-w-[42rem] text-left text-xs">
                <caption className="sr-only">Exact projected income, expenses, and cumulative net cash flow by forecast date</caption>
                <thead className="sticky top-0 bg-[var(--bg-secondary)] text-[var(--text-primary)]">
                  <tr>
                    <th scope="col" className="p-2">Date</th>
                    <th scope="col" className="p-2">Projected income</th>
                    <th scope="col" className="p-2">Projected expenses</th>
                    <th scope="col" className="p-2">Projected cumulative net cash flow</th>
                  </tr>
                </thead>
                <tbody>
                  {chartData.map((point) => (
                    <tr key={point.date} className="border-t border-[var(--border-color)]">
                      <th scope="row" className="whitespace-nowrap p-2 font-medium">{formatDate(point.date, { dateStyle: "medium" })}</th>
                      <td className="whitespace-nowrap p-2">{formatMoney(point.exact.projectedIncome, currency)}</td>
                      <td className="whitespace-nowrap p-2">{formatMoney(point.exact.projectedExpenses, currency)}</td>
                      <td className="whitespace-nowrap p-2">{formatMoney(point.exact.projectedCumulativeNetCashFlow, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
