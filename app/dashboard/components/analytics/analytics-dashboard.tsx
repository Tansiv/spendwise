"use client";

import { useEffect, useState, useTransition } from "react";
import {
  getCategoryBreakdown,
  getFinancialSummary,
  getMonthlyCashFlow,
  getSpendingTrends,
} from "@/app/actions/analytics";
import type {
  AnalyticsRange,
  FinancialSummary as FinancialSummaryType,
} from "@/types/analytics";

import AnalyticsRangeSelector from "./analytics-range-selector";
import FinancialSummary from "./financial-summary";
import MonthlyCashFlowChart from "./monthly-cash-flow-chart";
import CategoryBreakdownChart from "./category-breakdown-chart";
import SpendingTrendsChart from "./spending-trends-chart";
import AnalyticsLoading from "./analytics-loading";
import AnalyticsError from "./analytics-error";
import { BarChart3 } from "lucide-react";

type AnalyticsDashboardProps = {
  initialCurrency?: string;
};

export default function AnalyticsDashboard({
  initialCurrency = "USD",
}: AnalyticsDashboardProps) {
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [, startTransition] = useTransition();

  const [summary, setSummary] = useState<FinancialSummaryType>({
    totalIncome: "0.00",
    totalExpenses: "0.00",
    netCashFlow: "0.00",
    savingsRate: null,
    currency: initialCurrency,
  });

  const [cashFlow, setCashFlow] = useState<{ month: string; income: string; expenses: string; netCashFlow: string }[]>([]);
  const [categories, setCategories] = useState<{ category: string; total: string; percentage: number }[]>([]);
  const [trends, setTrends] = useState<{ date: string; expenses: string }[]>([]);

  useEffect(() => {
    let ignore = false;

    async function loadAnalytics() {
      try {
        const [
          summaryRes,
          cashFlowRes,
          categoriesRes,
          trendsRes,
        ] = await Promise.all([
          getFinancialSummary({ range }),
          getMonthlyCashFlow({ range }),
          getCategoryBreakdown({ range }),
          getSpendingTrends({ range }),
        ]);

        if (ignore) return;

        if (!summaryRes.success) {
          setError(summaryRes.error);
          return;
        }

        setSummary(summaryRes.data);

        if (cashFlowRes.success) setCashFlow(cashFlowRes.data);
        if (categoriesRes.success) setCategories(categoriesRes.data);
        if (trendsRes.success) setTrends(trendsRes.data);

        setError("");
      } catch {
        if (!ignore) {
          setError("Unable to load financial analytics. Please try again.");
        }
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    }

    void loadAnalytics();

    return () => {
      ignore = true;
    };
  }, [range, retryKey]);

  const handleRangeChange = (newRange: AnalyticsRange) => {
    startTransition(() => {
      setIsLoading(true);
      setError("");
      setRange(newRange);
    });
  };

  const handleRetry = () => {
    setIsLoading(true);
    setError("");
    setRetryKey((prev) => prev + 1);
  };

  return (
    <section className="space-y-6">
      {/* Analytics Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent-secondary)]/15 flex items-center justify-center text-[var(--accent-secondary)]">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-[var(--text-primary)]">
              Financial Overview
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Real-time summary of your inflows, outflows, and savings.
            </p>
          </div>
        </div>

        <AnalyticsRangeSelector
          value={range}
          onChange={handleRangeChange}
          disabled={isLoading}
        />
      </div>

      {/* Analytics Body */}
      {isLoading ? (
        <AnalyticsLoading />
      ) : error ? (
        <AnalyticsError error={error} onRetry={handleRetry} />
      ) : (
        <div className="space-y-6">
          {/* Summary Cards */}
          <FinancialSummary data={summary} />

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <MonthlyCashFlowChart data={cashFlow} currency={summary.currency} />
            <CategoryBreakdownChart
              data={categories}
              currency={summary.currency}
            />
            <SpendingTrendsChart data={trends} currency={summary.currency} />
          </div>
        </div>
      )}
    </section>
  );
}
