
"use client";

import type { TransactionType } from "@/types/transaction";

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
    "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  return (
    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label
          htmlFor="transaction-search"
          className="mb-1 block text-sm font-medium text-gray-700"
        >
          Search transactions
        </label>
        <input
          id="transaction-search"
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by title or description..."
          className={inputClass}
        />
      </div>

      <div>
        <label
          htmlFor="transaction-type-filter"
          className="mb-1 block text-sm font-medium text-gray-700"
        >
          Transaction type
        </label>
        <select
          id="transaction-type-filter"
          value={type}
          onChange={(event) =>
            onTypeChange(event.target.value as "all" | TransactionType)
          }
          className={inputClass}
        >
          <option value="all">All types</option>
          <option value="income">Income</option>
          <option value="expense">Expense</option>
        </select>
      </div>

      <div>
        <label
          htmlFor="transaction-category-filter"
          className="mb-1 block text-sm font-medium text-gray-700"
        >
          Category
        </label>
        <input
          id="transaction-category-filter"
          type="text"
          value={category}
          onChange={(event) => onCategoryChange(event.target.value)}
          placeholder="Enter an exact category..."
          maxLength={50}
          className={inputClass}
        />
      </div>
    </div>
  );
}
