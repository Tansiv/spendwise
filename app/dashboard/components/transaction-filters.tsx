
"use client";

import type { TransactionType } from "@/types/transaction";
import { Search, Tag } from "lucide-react";

type TransactionFiltersProps = {
  search: string;
  type: "all" | TransactionType;
  category: string;
  startDate: string;
  endDate: string;
  onSearchChange: (value: string) => void;
  onTypeChange: (value: "all" | TransactionType) => void;
  onCategoryChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
};

export default function TransactionFilters({
  search,
  type,
  category,
  startDate,
  endDate,
  onSearchChange,
  onTypeChange,
  onCategoryChange,
  onStartDateChange,
  onEndDateChange,
}: TransactionFiltersProps) {
  const inputClass =
    "w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none focus:border-[#D46743] focus:ring-2 focus:ring-[#D46743]/25 transition-all placeholder:text-[var(--text-muted)]";

  return (
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-4 shadow-sm">
      <div className="sm:col-span-2">
        <label
          htmlFor="transaction-search"
          className="mb-2 block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider"
        >
          Search Transactions
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--text-muted)]">
            <Search className="w-4 h-4" />
          </div>
          <input
            id="transaction-search"
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search by title or description..."
            className={`${inputClass} pl-10`}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="transaction-type-filter"
          className="mb-2 block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider"
        >
          Transaction Type
        </label>
        <select
          id="transaction-type-filter"
          value={type}
          onChange={(event) =>
            onTypeChange(event.target.value as "all" | TransactionType)
          }
          className={inputClass}
        >
          <option value="all" className="bg-[var(--bg-secondary)] text-[var(--text-primary)]">All Types</option>
          <option value="income" className="bg-[var(--bg-secondary)] text-emerald-700 dark:text-emerald-400 font-bold">Income (+)</option>
          <option value="expense" className="bg-[var(--bg-secondary)] text-[#D46743]">Expense (-)</option>
        </select>
      </div>
      <div>
        <label htmlFor="transaction-start-date" className="mb-2 block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">From date</label>
        <input id="transaction-start-date" type="date" value={startDate} max={endDate || undefined} onChange={(event) => onStartDateChange(event.target.value)} className={inputClass} />
      </div>
      <div>
        <label htmlFor="transaction-end-date" className="mb-2 block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">To date</label>
        <input id="transaction-end-date" type="date" value={endDate} min={startDate || undefined} onChange={(event) => onEndDateChange(event.target.value)} className={inputClass} />
      </div>

      <div>
        <label
          htmlFor="transaction-category-filter"
          className="mb-2 block text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider"
        >
          Category Filter
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--text-muted)]">
            <Tag className="w-4 h-4" />
          </div>
          <input
            id="transaction-category-filter"
            type="text"
            value={category}
            onChange={(event) => onCategoryChange(event.target.value)}
            placeholder="Enter category name..."
            maxLength={50}
            className={`${inputClass} pl-10`}
          />
        </div>
      </div>
    </div>
  );
}

