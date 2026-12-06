import type { FinancialSummary as FinancialSummaryType } from "@/types/analytics";
import { TrendingUp, TrendingDown, Scale, PiggyBank } from "lucide-react";

type FinancialSummaryProps = {
  data: FinancialSummaryType;
};

function formatCurrencyDisplay(amountStr: string, currency: string) {
  const isNegative = amountStr.startsWith("-");
  const cleanAmount = isNegative ? amountStr.slice(1) : amountStr;
  const [intPart, decPart] = cleanAmount.split(".");
  const formattedInt = Number(intPart || "0").toLocaleString();
  const formatted = `${formattedInt}.${decPart || "00"}`;

  return {
    display: `${isNegative ? "-" : ""}${currency} ${formatted}`,
    isNegative,
  };
}

export default function FinancialSummary({ data }: FinancialSummaryProps) {
  const incomeFormatted = formatCurrencyDisplay(data.totalIncome, data.currency);
  const expensesFormatted = formatCurrencyDisplay(data.totalExpenses, data.currency);
  const netCashFlowFormatted = formatCurrencyDisplay(data.netCashFlow, data.currency);

  const isNetPositive = !netCashFlowFormatted.isNegative && data.netCashFlow !== "0.00";
  const isNetNegative = netCashFlowFormatted.isNegative;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Total Income */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 relative overflow-hidden transition-all shadow-sm hover:border-[#166534]/40 dark:hover:border-[#4ADE80]/40">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
            Total Income
          </span>
          <div className="w-8 h-8 rounded-xl bg-[#22C55E]/15 text-[#166534] dark:text-[#4ADE80] flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
        <p className="mt-3 text-2xl font-extrabold text-[var(--text-primary)] tracking-tight tabular-nums">
          {incomeFormatted.display}
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Total earnings recorded
        </p>
      </div>

      {/* Total Expenses */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 relative overflow-hidden transition-all shadow-sm hover:border-[#D46743]/40">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
            Total Expenses
          </span>
          <div className="w-8 h-8 rounded-xl bg-[#D46743]/15 text-[#D46743] flex items-center justify-center">
            <TrendingDown className="w-4 h-4" />
          </div>
        </div>
        <p className="mt-3 text-2xl font-extrabold text-[#D46743] tracking-tight tabular-nums">
          {expensesFormatted.display}
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Total spending recorded
        </p>
      </div>

      {/* Net Cash Flow */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 relative overflow-hidden transition-all shadow-sm hover:border-[var(--accent-secondary)]/50">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
            Net Cash Flow
          </span>
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center ${
              isNetNegative
                ? "bg-[#D46743]/15 text-[#D46743]"
                : isNetPositive
                ? "bg-[#22C55E]/15 text-[#166534] dark:text-[#4ADE80]"
                : "bg-[var(--border-subtle)] text-[var(--text-secondary)]"
            }`}
          >
            <Scale className="w-4 h-4" />
          </div>
        </div>
        <p
          className={`mt-3 text-2xl font-extrabold tracking-tight tabular-nums ${
            isNetNegative
              ? "text-[#D46743]"
              : isNetPositive
              ? "text-[#166534] dark:text-[#4ADE80]"
              : "text-[var(--text-primary)]"
          }`}
        >
          {netCashFlowFormatted.display}
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {isNetNegative
            ? "Outflows exceed inflows"
            : isNetPositive
            ? "Positive cash flow"
            : "Break-even flow"}
        </p>
      </div>

      {/* Savings Rate */}
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 relative overflow-hidden transition-all shadow-sm hover:border-[#BFE7EA]/60">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
            Savings Rate
          </span>
          <div className="w-8 h-8 rounded-xl bg-[#BFE7EA]/30 text-[#0E626B] dark:text-[#BFE7EA] flex items-center justify-center">
            <PiggyBank className="w-4 h-4" />
          </div>
        </div>
        <p className="mt-3 text-2xl font-extrabold text-[var(--text-primary)] tracking-tight tabular-nums">
          {data.savingsRate !== null ? `${data.savingsRate.toFixed(1)}%` : "N/A"}
        </p>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          {data.savingsRate !== null
            ? "Calculated from income"
            : "No income in period"}
        </p>
      </div>
    </div>
  );
}
