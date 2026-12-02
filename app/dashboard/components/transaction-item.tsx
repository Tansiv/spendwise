
import type { SerializedTransaction } from "@/types/transaction";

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
    <article className="flex flex-col gap-3 rounded-lg border border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h3 className="truncate font-medium text-gray-900">
          {transaction.title}
        </h3>

        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <span>{transaction.category}</span>
          <span aria-hidden="true">{"\u2022"}</span>
          <span>{formatDate(transaction.date)}</span>
          <span aria-hidden="true">{"\u2022"}</span>
          <span>{isIncome ? "Income" : "Expense"}</span>
        </div>

        {transaction.description && (
          <p className="mt-2 break-words text-sm text-gray-500">
            {transaction.description}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
        <p
          className={`font-semibold tabular-nums ${
            isIncome ? "text-green-700" : "text-red-700"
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
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            Edit
          </button>

          <button
            type="button"
            onClick={() => onDelete(transaction)}
            disabled={isDeleting}
            aria-label={`Delete transaction: ${transaction.title}`}
            className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDeleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </article>
  );
}
