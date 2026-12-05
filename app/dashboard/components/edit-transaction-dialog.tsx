
"use client";

"use client";

import { useEffect } from "react";
import { updateTransaction } from "@/app/actions/transactions";
import type {
  SerializedTransaction,
  TransactionFormValues,
} from "@/types/transaction";
import TransactionForm from "./transaction-form";
import { X, Edit3 } from "lucide-react";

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
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-md"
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
        className="my-auto w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="mb-6 flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Edit3 className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <h2
                id="edit-transaction-title"
                className="text-lg font-bold text-white"
              >
                Edit Transaction
              </h2>
              <p className="text-xs text-slate-400">
                Update record details. Amounts are in {currency}.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit transaction dialog"
            className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-slate-400 hover:bg-slate-800 hover:text-white transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <TransactionForm
          key={transaction.id}
          idPrefix="edit-transaction"
          initialValues={initialValues}
          onSubmit={handleUpdate}
          submitLabel="Save Changes"
          resetOnSuccess={false}
          onCancel={onClose}
        />
      </section>
    </div>
  );
}
