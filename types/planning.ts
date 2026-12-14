export type ForecastRange = 30 | 60 | 90;

export type ForecastSummary = {
  projectedIncome: string;
  projectedExpenses: string;
  projectedNetCashFlow: string;
  projectedCumulativeNetCashFlow: string; // net cash flow across forecasted dates, never an account balance
};

export type ForecastTimelineEntry = {
  date: string;
  projectedIncome: string;
  projectedExpenses: string;
  projectedCumulativeNetCashFlow: string;
};

export type ObligationStatus = "OVERDUE" | "DUE_TODAY" | "UPCOMING";

export type UpcomingFinancialObligation = {
  id: string;
  title: string;
  amount: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  dueDate: string;
  status: ObligationStatus;
};

export type ForecastOccurrenceInput = {
  recurringTransactionId: string;
  occurrenceDate: string;
  status: "PENDING" | "PROCESSED" | "SKIPPED" | "DELETED";
  hasTransaction: boolean;
};

export type FinancialPlanningData = {
  range: ForecastRange;
  summary: ForecastSummary;
  timeline: ForecastTimelineEntry[];
  upcomingObligations: UpcomingFinancialObligation[];
};
