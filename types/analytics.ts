export type AnalyticsRange = "30d" | "3m" | "6m" | "12m";

export type FinancialSummary = {
  totalIncome: string;
  totalExpenses: string;
  netCashFlow: string;
  savingsRate: number | null;
  currency: string;
};

export type MonthlyCashFlow = {
  month: string;
  income: string;
  expenses: string;
  netCashFlow: string;
};

export type CategoryBreakdown = {
  category: string;
  total: string;
  percentage: number;
};

export type SpendingTrend = {
  date: string;
  expenses: string;
};

export type AnalyticsActionResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export type AnalyticsRangeInput = {
  range: AnalyticsRange;
};
