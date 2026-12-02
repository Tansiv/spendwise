
"use client";

import { useCallback, useState } from "react";

import { createTransaction } from "@/app/actions/transactions";
import type { TransactionFormValues } from "@/types/transaction";

import TransactionForm from "./transaction-form";
import TransactionList from "./transaction-list";

type TransactionManagerProps = {
  currency: string;
};

export default function TransactionManager({
  currency,
}: TransactionManagerProps) {
  const [refreshKey, setRefreshKey] = useState(0);

  const handleTransactionsChanged = useCallback(() => {
    setRefreshKey((current) => current + 1);
  }, []);

  async function handleCreate(values: TransactionFormValues) {
    const result = await createTransaction(values);

    if (!result.success) {
      throw new Error(result.error);
    }

    handleTransactionsChanged();
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
      <TransactionForm onSubmit={handleCreate} />

      <TransactionList
        currency={currency}
        refreshKey={refreshKey}
        onTransactionsChanged={handleTransactionsChanged}
      />
    </div>
  );
}
