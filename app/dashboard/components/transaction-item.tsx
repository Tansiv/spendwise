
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
    <article className="flex flex-col gap-4 rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 sm:flex-row sm:items-center sm:justify-between hover:border-[#D46743]/40 transition-all shadow-sm backdrop-blur-sm">
      <div className="flex items-start gap-4 min-w-0">
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
          isIncome 
            ? "bg-emerald-950/20 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 dark:bg-emerald-500/15" 
            : "bg-[#D46743]/10 border-[#D46743]/30 text-[#D46743]"
        }`}>
          {isIncome ? <ArrowUpRight className="w-5 h-5 stroke-[2.5]" /> : <ArrowDownLeft className="w-5 h-5 stroke-[2.5]" />}
        </div>

        <div className="min-w-0">
          <h3 className="truncate font-bold text-[var(--text-primary)] text-base">
            {transaction.title}
          </h3>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-primary)] text-[var(--text-primary)] font-semibold border border-[var(--border-color)]">
              {transaction.category}
            </span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">{"\u2022"}</span>
            <span>{formatDate(transaction.date)}</span>
            <span aria-hidden="true" className="text-[var(--text-muted)]">{"\u2022"}</span>
            <span className={isIncome ? "text-emerald-700 dark:text-emerald-400 font-bold" : "text-[#D46743] font-semibold"}>
              {isIncome ? "Income" : "Expense"}
            </span>
          </div>

          {transaction.description && (
            <p className="mt-2 break-words text-sm text-[var(--text-secondary)] bg-[var(--bg-primary)] p-2.5 rounded-xl border border-[var(--border-color)]">
              {transaction.description}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-5 sm:justify-end border-t border-[var(--border-color)] pt-3 sm:border-t-0 sm:pt-0">
        <p
          className={`text-lg font-extrabold tabular-nums ${
            isIncome ? "text-emerald-700 dark:text-emerald-400" : "text-[#D46743]"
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:bg-[var(--border-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D46743]"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#E89B5B]" />
            Edit
          </button>

          <button
            type="button"
            onClick={() => onDelete(transaction)}
            disabled={isDeleting}
            aria-label={`Delete transaction: ${transaction.title}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D46743]/30 bg-[#D46743]/10 px-3.5 py-2 text-xs font-semibold text-[#D46743] transition hover:bg-[#D46743]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D46743] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </article>
  );
}

