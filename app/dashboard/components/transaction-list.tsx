
"use client";

import { useCallback, useEffect, useState } from "react";

import {
  deleteTransaction,
  getTransactions,
} from "@/app/actions/transactions";

import type {
  SerializedTransaction,
  TransactionType,
} from "@/types/transaction";

import TransactionItem from "./transaction-item";
import TransactionFilters from "./transaction-filters";
import EditTransactionDialog from "./edit-transaction-dialog";

type TransactionListProps = {
  currency: string;
  refreshKey: number;
  onTransactionsChanged: () => void;
};

const PAGE_SIZE = 10;

export default function TransactionList({
  currency,
  refreshKey,
  onTransactionsChanged,
}: TransactionListProps) {
  const [transactions, setTransactions] = useState<
    SerializedTransaction[]
  >([]);

  const [selectedTransaction, setSelectedTransaction] =
    useState<SerializedTransaction | null>(null);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [type, setType] = useState<"all" | TransactionType>("all");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deletingTransactionId, setDeletingTransactionId] =
    useState<string | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    let active = true;

    async function loadTransactions() {
      setIsLoading(true);
      setError("");

      try {
        const result = await getTransactions({
          page,
          pageSize: PAGE_SIZE,
          type: type === "all" ? undefined : type,
          category: category.trim() || undefined,
          search: debouncedSearch || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        });

        if (!active) return;

        if (!result.success) {
          setError(result.error);
          setTransactions([]);
          setTotal(0);
          setTotalPages(1);
          return;
        }

        setTransactions(result.data.transactions);
        setTotal(result.data.pagination.total);
        setTotalPages(result.data.pagination.totalPages);
      } catch {
        if (active) {
          setError("Unable to load transactions. Please try again.");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadTransactions();

    return () => {
      active = false;
    };
  }, [
    page,
    type,
    category,
    debouncedSearch,
    startDate,
    endDate,
    refreshKey,
  ]);

  const handleEdit = useCallback(
    (transaction: SerializedTransaction) => {
      setSelectedTransaction(transaction);
    },
    []
  );

  const handleCloseEdit = useCallback(() => {
    setSelectedTransaction(null);
  }, []);

  const handleUpdated = useCallback(() => {
    setSelectedTransaction(null);
    onTransactionsChanged();
  }, [onTransactionsChanged]);

  const handleDelete = useCallback(
    async (transaction: SerializedTransaction) => {
      const confirmed = window.confirm(
        `Are you sure you want to permanently delete "${transaction.title}"? This action cannot be undone.`
      );

      if (!confirmed) return;

      setDeletingTransactionId(transaction.id);
      setDeleteError("");

      try {
        const result = await deleteTransaction(transaction.id);

        if (!result.success) {
          setDeleteError(result.error);
          return;
        }

        onTransactionsChanged();
      } catch {
        setDeleteError(
          "Unable to delete this transaction. Please try again."
        );
      } finally {
        setDeletingTransactionId(null);
      }
    },
    [onTransactionsChanged]
  );

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function handleTypeChange(value: "all" | TransactionType) {
    setType(value);
    setPage(1);
  }

  function handleCategoryChange(value: string) {
    setCategory(value);
    setPage(1);
  }

  return (
    <section className="min-w-0 rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6 shadow-sm">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-extrabold text-[var(--text-primary)]">
            Transaction history
          </h2>

          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {total} {total === 1 ? "transaction" : "transactions"} found
          </p>
        </div>
      </div>

      <TransactionFilters
        search={search}
        type={type}
        category={category}
        startDate={startDate}
        endDate={endDate}
        onSearchChange={handleSearchChange}
        onTypeChange={handleTypeChange}
        onCategoryChange={handleCategoryChange}
        onStartDateChange={(value) => { setStartDate(value); setPage(1); }}
        onEndDateChange={(value) => { setEndDate(value); setPage(1); }}
      />

      {deleteError && (
        <div
          className="mb-4 rounded-xl bg-[#D46743]/10 border border-[#D46743]/30 p-3 text-sm text-[#D46743] font-semibold"
          role="alert"
        >
          {deleteError}
        </div>
      )}

      {isLoading ? (
        <div
          className="space-y-3 py-6"
          role="status"
          aria-live="polite"
        >
          <div className="h-16 animate-pulse rounded-2xl bg-[var(--border-subtle)]" />
          <div className="h-16 animate-pulse rounded-2xl bg-[var(--border-subtle)]" />
          <div className="h-16 animate-pulse rounded-2xl bg-[var(--border-subtle)]" />
          <span className="sr-only">Loading transactions...</span>
        </div>
      ) : error ? (
        <div
          className="rounded-xl bg-[#D46743]/10 border border-[#D46743]/30 p-4 text-sm text-[#D46743] font-semibold"
          role="alert"
        >
          {error}
        </div>
      ) : transactions.length === 0 ? (
        <div className="rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] px-4 py-12 text-center">
          <h3 className="font-bold text-[var(--text-primary)]">
            No transactions found
          </h3>

          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Try changing your search or filters, or add a transaction.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {transactions.map((transaction) => (
            <TransactionItem
              key={transaction.id}
              transaction={transaction}
              currency={currency}
              onEdit={handleEdit}
              onDelete={handleDelete}
              isDeleting={deletingTransactionId === transaction.id}
            />
          ))}
        </div>
      )}

      <div className="mt-6 flex items-center justify-between border-t border-[var(--border-color)] pt-4">
        <p className="text-sm text-[var(--text-secondary)]">
          Page {page} of {totalPages}
        </p>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page <= 1 || isLoading}
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--border-subtle)] disabled:cursor-not-allowed disabled:opacity-40 transition"
          >
            Previous
          </button>

          <button
            type="button"
            onClick={() =>
              setPage((current) => Math.min(totalPages, current + 1))
            }
            disabled={page >= totalPages || isLoading}
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--border-subtle)] disabled:cursor-not-allowed disabled:opacity-40 transition"
          >
            Next
          </button>
        </div>
      </div>

      {selectedTransaction && (
        <EditTransactionDialog
          transaction={selectedTransaction}
          currency={currency}
          onClose={handleCloseEdit}
          onUpdated={handleUpdated}
        />
      )}
    </section>
  );
}

