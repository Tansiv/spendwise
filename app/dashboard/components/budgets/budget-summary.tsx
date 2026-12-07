import { formatCurrency } from "../budget-utils";

type Props = { summary: { budgeted: number; spent: number; remaining: number; percentage: number }; currency: string };
export default function BudgetSummary({ summary, currency }: Props) {
  const cards = [
    ["Total budgeted", summary.budgeted, "text-[var(--accent-secondary)]"],
    ["Total spent", summary.spent, "text-[#D46743]"],
    ["Remaining balance", summary.remaining, summary.remaining < 0 ? "text-red-500" : "text-emerald-600"],
  ] as const;
  return <div className="grid gap-4 sm:grid-cols-3">
    {cards.map(([label, value, color]) => <div key={label} className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 shadow-sm">
      <p className="text-sm text-[var(--text-secondary)]">{label}</p><p className={`mt-2 text-2xl font-bold tabular-nums ${color}`}>{formatCurrency(value, currency)}</p>
    </div>)}
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 shadow-sm sm:col-span-3 md:col-span-1"><p className="text-sm text-[var(--text-secondary)]">Overall utilization</p><p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">{summary.percentage.toFixed(1)}%</p></div>
  </div>;
}

