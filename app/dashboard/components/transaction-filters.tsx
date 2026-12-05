
"use client";

import type { TransactionType } from "@/types/transaction";
import { Search, Tag } from "lucide-react";

type TransactionFiltersProps = {
  search: string;
  type: "all" | TransactionType;
  category: string;
  onSearchChange: (value: string) => void;
  onTypeChange: (value: "all" | TransactionType) => void;
  onCategoryChange: (value: string) => void;
};

export default function TransactionFilters({
  search,
  type,
  category,
  onSearchChange,
  onTypeChange,
  onCategoryChange,
}: TransactionFiltersProps) {
  const inputClass =
    "w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/25 transition-all placeholder:text-slate-600";

  return (
    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-2xl border border-slate-800/80 bg-slate-950/40 p-4">
      <div className="sm:col-span-2">
        <label
          htmlFor="transaction-search"
          className="mb-2 block text-xs font-semibold text-slate-300 uppercase tracking-wider"
        >
          Search Transactions
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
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
          className="mb-2 block text-xs font-semibold text-slate-300 uppercase tracking-wider"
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
          <option value="all" className="bg-slate-900">All Types</option>
          <option value="income" className="bg-slate-900 text-emerald-400">Income (+)</option>
          <option value="expense" className="bg-slate-900 text-rose-400">Expense (-)</option>
        </select>
      </div>

      <div>
        <label
          htmlFor="transaction-category-filter"
          className="mb-2 block text-xs font-semibold text-slate-300 uppercase tracking-wider"
        >
          Category Filter
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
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
