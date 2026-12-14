// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import ForecastSummary from "@/app/dashboard/components/planning/forecast-summary";
import type { FinancialPlanningData } from "@/types/planning";

function forecast(income: string, expenses: string, net: string): FinancialPlanningData {
  return {
    range: 30,
    summary: {
      projectedIncome: income,
      projectedExpenses: expenses,
      projectedNetCashFlow: net,
      projectedCumulativeNetCashFlow: net,
    },
    timeline: [],
    upcomingObligations: [],
  };
}

describe("ForecastSummary", () => {
  it("renders exact projected income, expenses, and positive net strings", () => {
    render(<ForecastSummary data={forecast("9999999999.99", "0.10", "9999999999.89")} currency="USD" />);
    expect(screen.getByText("Projected Recurring Income")).toBeInTheDocument();
    expect(screen.getByText("$9,999,999,999.99")).toBeInTheDocument();
    expect(screen.getByText("Projected Recurring Expenses")).toBeInTheDocument();
    expect(screen.getByText("$0.10")).toBeInTheDocument();
    expect(screen.getByText("Projected Net Cash Flow")).toBeInTheDocument();
    expect(screen.getByText("$9,999,999,999.89")).toHaveClass("text-[#0E626B]");
    expect(screen.queryByText(/account balance|available balance|bank balance/i)).not.toBeInTheDocument();
  });

  it("formats fractional cents according to formatMoney's two-decimal contract", () => {
    render(<ForecastSummary data={forecast("0.10", "0.20", "-0.10")} currency="USD" />);
    expect(screen.getByText("$0.10")).toBeInTheDocument();
    expect(screen.getByText("$0.20")).toBeInTheDocument();
    expect(screen.getByText("-$0.10")).toHaveClass("text-[#D46743]");
  });

  it("styles zero net cash flow neutrally", () => {
    render(<ForecastSummary data={forecast("10.00", "10.00", "0.00")} currency="USD" />);
    expect(screen.getByText("$0.00")).toHaveClass("text-[var(--text-secondary)]");
  });

  it("preserves the formatter's rejection of values with fractional precision beyond cents", () => {
    expect(() => render(<ForecastSummary data={forecast("1.005", "0.00", "1.005")} currency="USD" />))
      .toThrow("Invalid decimal amount.");
  });
});
