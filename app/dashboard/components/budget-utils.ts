import type { BudgetWithSpending } from "@/types/budget";

function toCents(value: string | number): number {
  const normalized = String(value).trim();
  const match = normalized.match(/^(-?)(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return Math.round(Number(normalized) * 100);
  const sign = match[1] === "-" ? -1 : 1;
  const whole = match[2];
  const fraction = (match[3] ?? "").padEnd(2, "0");
  return sign * (Number(whole) * 100 + Number(fraction));
}

export function calculateBudgetSummary(budgets: BudgetWithSpending[]) {
  const totals = budgets.reduce(
    (result, budget) => ({
      budgeted: result.budgeted + toCents(budget.amount),
      spent: result.spent + toCents(budget.spent),
      remaining: result.remaining + toCents(budget.remaining),
    }),
    { budgeted: 0, spent: 0, remaining: 0 },
  );
  return {
    budgeted: totals.budgeted / 100,
    spent: totals.spent / 100,
    remaining: totals.remaining / 100,
    percentage: totals.budgeted > 0 ? (totals.spent / totals.budgeted) * 100 : 0,
  };
}

export function formatCurrency(value: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(value);
}
