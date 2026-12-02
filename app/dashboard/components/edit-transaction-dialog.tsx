
"use client";

import { useEffect } from "react";

import { updateTransaction } from "@/app/actions/transactions";
import type {
  SerializedTransaction,
  TransactionFormValues,
} from "@/types/transaction";

import TransactionForm from "./transaction-form";

type EditTransactionDialogProps = {
  transaction: SerializedTransaction;
  currency: string;
  onClose: () => void;
  onUpdated: () => void;
};

export default function EditTransactionDialog({
  transaction,
  currency,
  onClose,
  onUpdated,
}: EditTransactionDialogProps) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const initialValues: TransactionFormValues = {
    title: transaction.title,
    amount: transaction.amount,
    type: transaction.type,
    category: transaction.category,
    description: transaction.description ?? "",
    date: transaction.date.slice(0, 10),
  };

  async function handleUpdate(values: TransactionFormValues) {
    const result = await updateTransaction({
      id: transaction.id,
      ...values,
    });

    if (!result.success) {
      throw new Error(result.error);
    }

    onUpdated();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-transaction-title"
        className="my-auto w-full max-w-xl rounded-xl bg-white p-6 shadow-xl"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2
              id="edit-transaction-title"
              className="text-xl font-semibold text-gray-900"
            >
              Edit transaction
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Update the details of this transaction. Amounts are displayed
              in {currency}.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit transaction dialog"
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            <span aria-hidden="true">{"\u00D7"}</span>
          </button>
        </div>

        <TransactionForm
          key={transaction.id}
          idPrefix="edit-transaction"
          initialValues={initialValues}
          onSubmit={handleUpdate}
          submitLabel="Save changes"
          resetOnSuccess={false}
          onCancel={onClose}
        />
      </section>
    </div>
  );
}
