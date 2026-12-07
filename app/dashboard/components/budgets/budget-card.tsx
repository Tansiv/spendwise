import { Pencil, Trash2 } from "lucide-react";
import type { BudgetWithSpending } from "@/types/budget";
import { formatCurrency } from "../budget-utils";

export default function BudgetCard({ budget, currency, onEdit, onDelete }: { budget: BudgetWithSpending; currency: string; onEdit: () => void; onDelete: () => void }) {
  const status = budget.status === "normal" ? "Normal" : budget.status === "warning" ? "Near limit" : "Over budget";
  const tone = budget.status === "normal" ? "text-emerald-600 bg-emerald-500/10" : budget.status === "warning" ? "text-amber-600 bg-amber-500/10" : "text-red-600 bg-red-500/10";
  return <article className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 shadow-sm">
    <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-[var(--text-primary)]">{budget.category}</h3><p className="text-sm text-[var(--text-secondary)]">Budget {formatCurrency(Number(budget.amount), currency)}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>{status}</span></div>
    <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-[var(--border-color)]"><div className={`h-full ${budget.status === "exceeded" ? "bg-red-500" : budget.status === "warning" ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${Math.min(budget.percentage, 100)}%` }} role="progressbar" aria-label={`${budget.category} utilization`} aria-valuenow={Math.min(Math.max(budget.percentage, 0), 100)} aria-valuemin={0} aria-valuemax={100} /></div>
    <div className="mt-4 grid grid-cols-3 gap-2 text-sm"><div><p className="text-[var(--text-secondary)]">Spent</p><p className="font-semibold">{formatCurrency(Number(budget.spent), currency)}</p></div><div><p className="text-[var(--text-secondary)]">Remaining</p><p className={`font-semibold ${Number(budget.remaining) < 0 ? "text-red-600" : ""}`}>{formatCurrency(Number(budget.remaining), currency)}</p></div><div><p className="text-[var(--text-secondary)]">Used</p><p className="font-semibold">{budget.percentage.toFixed(1)}%</p></div></div>
    <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onEdit} className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] px-3 py-2 text-sm font-medium hover:bg-[var(--bg-secondary)]"><Pencil className="h-4 w-4" /> Edit</button><button type="button" onClick={onDelete} aria-label={`Delete ${budget.category} budget`} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /> Delete</button></div>
  </article>;
}

