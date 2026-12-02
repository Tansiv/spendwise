
import type { CreateTransactionInput } from "@/lib/validations/transaction";

/**
 * Represents a transaction returned by the server action.
 *
 * Monetary amounts remain strings to preserve decimal precision.
 * Dates are serialized ISO strings.
 */
export type Transaction = {
  id: string;
  title: string;
  amount: string;
  type: "income" | "expense";
  category: string;
  description: string | null;
  date: string;
  createdAt: string;
  updatedAt: string;
};

/**
 * The validated input accepted by the create transaction form.
 * This type is derived from the existing Zod schema.
 */
export type TransactionFormValues = CreateTransactionInput;

/**
 * Filters supported by the transaction query action.
 */
export type TransactionFilters = {
  page: number;
  pageSize: number;
  type?: "income" | "expense";
  category?: string;
  search?: string;
};

/**
 * Pagination metadata returned by getTransactions.
 */
export type TransactionPagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

/**
 * Standard response format returned by transaction server actions.
 */
export type TransactionActionResult<T> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

    /**
 * Shared transaction type names used by the UI and server actions.
 */
export type TransactionType = "income" | "expense";

export type SerializedTransaction = Transaction;