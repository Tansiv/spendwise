
import type { SerializedTransaction } from "@/types/transaction";
import { ArrowUpRight, ArrowDownLeft, Edit3, Trash2 } from "lucide-react";

type TransactionItemProps = {
  transaction: SerializedTransaction;
  currency: string;
  onEdit: (transaction: SerializedTransaction) => void;
  onDelete: (transaction: SerializedTransaction) => void;
  isDeleting?: boolean;
};

function formatAmount(amount: string, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency || "USD",
    }).format(Number(amount));
  } catch {
    return `${currency} ${amount}`;
  }
}

function formatDate(date: string) {
  const dateOnly = date.slice(0, 10);
  const utcDate = new Date(`${dateOnly}T00:00:00.000Z`);

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(utcDate);
}

export default function TransactionItem({
  transaction,
  currency,
  onEdit,
  onDelete,
  isDeleting = false,
}: TransactionItemProps) {
  const isIncome = transaction.type === "income";

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:flex-row sm:items-center sm:justify-between hover:border-slate-700 transition-all shadow-lg backdrop-blur-sm">
      <div className="flex items-start gap-4 min-w-0">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
          isIncome 
            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" 
            : "bg-rose-500/10 border-rose-500/20 text-rose-400"
        }`}>
          {isIncome ? <ArrowUpRight className="w-5 h-5 stroke-[2.5]" /> : <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />}
        </div>

        <div className="min-w-0">
          <h3 className="truncate font-semibold text-white text-base">
            {transaction.title}
          </h3>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-medium border border-slate-700/60">
              {transaction.category}
            </span>
            <span aria-hidden="true" className="text-slate-600">{"\u2022"}</span>
            <span>{formatDate(transaction.date)}</span>
            <span aria-hidden="true" className="text-slate-600">{"\u2022"}</span>
            <span className={isIncome ? "text-emerald-400 font-medium" : "text-rose-400 font-medium"}>
              {isIncome ? "Income" : "Expense"}
            </span>
          </div>

          {transaction.description && (
            <p className="mt-2 break-words text-sm text-slate-400/90 bg-slate-950/40 p-2.5 rounded-xl border border-slate-800/60">
              {transaction.description}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-5 sm:justify-end border-t border-slate-800/60 pt-3 sm:border-t-0 sm:pt-0">
        <p
          className={`text-lg font-bold tabular-nums ${
            isIncome ? "text-emerald-400" : "text-rose-400"
          }`}
        >
          {isIncome ? "+" : "\u2212"}
          {formatAmount(transaction.amount, currency)}
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onEdit(transaction)}
            aria-label={`Edit transaction: ${transaction.title}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit
          </button>

          <button
            type="button"
            onClick={() => onDelete(transaction)}
            disabled={isDeleting}
            aria-label={`Delete transaction: ${transaction.title}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </article>
  );
}
