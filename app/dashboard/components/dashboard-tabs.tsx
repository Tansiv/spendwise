"use client";
import { useState } from "react";
import { BarChart3, List, WalletCards, TrendingUp, Repeat2 } from "lucide-react";
import AnalyticsDashboard from "./analytics/analytics-dashboard";
import TransactionManager from "./transaction-manager";
import BudgetDashboard from "./budgets/budget-dashboard";
import PlanningDashboard from "./planning/planning-dashboard";
import RecurringManager from "./recurring/recurring-manager";

export default function DashboardTabs({ currency }: { currency: string }) {
  const [tab, setTab] = useState<"overview" | "transactions" | "budgets" | "recurring" | "planning">("overview");
  const [planningMounted, setPlanningMounted] = useState(false);
  const [recurringMounted, setRecurringMounted] = useState(false);

  const tabs = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "transactions", label: "Transactions", icon: List },
    { id: "budgets", label: "Budgets", icon: WalletCards },
    { id: "recurring", label: "Recurring", icon: Repeat2 },
    { id: "planning", label: "Planning", icon: TrendingUp },
  ] as const;

  const handleTabChange = (id: typeof tab) => {
    if (id === "recurring" && !recurringMounted) setRecurringMounted(true);
    if (id === "planning" && !planningMounted) {
      setPlanningMounted(true);
    }
    setTab(id);
  };

  return (
    <>
      <nav aria-label="Dashboard sections" className="flex gap-2 overflow-x-auto border-b border-[var(--border-color)] pb-2">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? "page" : undefined}
            onClick={() => handleTabChange(id)}
            className={
              "inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold " +
              (tab === id ? "bg-[#D46743] text-white" : "text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]")
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </nav>
      <div className="mt-8">
        {tab === "overview" && <AnalyticsDashboard initialCurrency={currency} />}
        {tab === "transactions" && <TransactionManager currency={currency} />}
        {tab === "budgets" && <BudgetDashboard currency={currency} />}
        {recurringMounted && (
          <div hidden={tab !== "recurring"} aria-hidden={tab !== "recurring"}>
            <RecurringManager currency={currency} />
          </div>
        )}
        {planningMounted && (
          <div hidden={tab !== "planning"} aria-hidden={tab !== "planning"} aria-labelledby="planning-heading">
            <PlanningDashboard currency={currency} />
          </div>
        )}
      </div>
    </>
  );
}
