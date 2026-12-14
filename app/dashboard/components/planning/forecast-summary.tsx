"use client";

import type { FinancialPlanningData } from "@/types/planning";
import { formatMoney } from "@/lib/financial/format-money";

type ForecastSummaryProps = {
  data: FinancialPlanningData;
  currency: string;
};

export default function ForecastSummary({ data, currency }: ForecastSummaryProps) {
  const { projectedIncome, projectedExpenses, projectedNetCashFlow } = data.summary;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6">
        <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
          Projected Recurring Income
        </span>
        <p className="mt-2 text-2xl font-extrabold text-[#0E626B] tracking-tight tabular-nums">
          {formatMoney(projectedIncome, currency)}
        </p>
      </div>
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6">
        <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
          Projected Recurring Expenses
        </span>
        <p className="mt-2 text-2xl font-extrabold text-[#D46743] tracking-tight tabular-nums">
          {formatMoney(projectedExpenses, currency)}
        </p>
      </div>
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6">
        <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
          Projected Net Cash Flow
        </span>
        <p className={`mt-2 text-2xl font-extrabold tracking-tight tabular-nums ${projectedNetCashFlow.startsWith("-") ? "text-[#D46743]" : projectedNetCashFlow === "0.00" ? "text-[var(--text-secondary)]" : "text-[#0E626B]"}`}>
          {formatMoney(projectedNetCashFlow, currency)}
        </p>
      </div>
    </div>
  );
}
