"use client";

import type { UpcomingFinancialObligation } from "@/types/planning";
import { formatMoney } from "@/lib/financial/format-money";

type UpcomingObligationsListProps = {
  obligations: UpcomingFinancialObligation[];
  currency: string;
};

export default function UpcomingObligationsList({ obligations, currency }: UpcomingObligationsListProps) {
  if (obligations.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6 text-center">
        <p className="text-[var(--text-secondary)]">No upcoming recurring obligations.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6">
      <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">
        Projected Recurring Obligations
      </h3>
      <p className="mb-4 text-xs text-[var(--text-secondary)]">Expected schedule dates. These entries have not necessarily been recorded as transactions.</p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
              <th className="pb-2 font-medium">Due date</th>
              <th className="pb-2 font-medium">Title</th>
              <th className="pb-2 font-medium">Type</th>
              <th className="pb-2 font-medium">Status</th>
              <th className="pb-2 font-medium text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-color)]">
            {obligations.map((obligation) => (
              <tr key={`${obligation.id}-${obligation.dueDate}`} className={obligation.status === "OVERDUE" ? "bg-red-500/5" : obligation.status === "DUE_TODAY" ? "bg-amber-500/5" : undefined}>
                <td className="py-2 text-[var(--text-secondary)]">{obligation.dueDate}</td>
                <td className="py-2 text-[var(--text-primary)]">{obligation.title}</td>
                <td className="py-2 text-[var(--text-secondary)]">{obligation.type}</td>
                <td className="py-2">
                  <span className={`inline-flex rounded-full px-2 py-1 text-xs font-bold ${obligation.status === "OVERDUE" ? "bg-red-500/15 text-red-700 dark:text-red-300" : obligation.status === "DUE_TODAY" ? "bg-amber-500/15 text-amber-800 dark:text-amber-300" : "bg-[var(--bg-secondary)] text-[var(--text-secondary)]"}`}>
                    {obligation.status === "DUE_TODAY" ? "Due today" : obligation.status === "OVERDUE" ? "Overdue" : "Upcoming"}
                  </span>
                </td>
                <td className="py-2 text-right tabular-nums font-medium">
                  {obligation.type === "INCOME" ? "+" : "−"} {formatMoney(obligation.amount, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
