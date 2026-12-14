// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import UpcomingObligationsList from "@/app/dashboard/components/planning/upcoming-obligations-list";

describe("UpcomingObligationsList", () => {
  it("visually distinguishes overdue, due-today, and future projections", () => {
    render(
      <UpcomingObligationsList
        currency="USD"
        obligations={[
          { id: "rent", title: "Rent", amount: "1200.00", type: "EXPENSE", category: "Housing", dueDate: "2026-11-30", status: "OVERDUE" },
          { id: "salary", title: "Salary", amount: "2500.00", type: "INCOME", category: "Income", dueDate: "2026-12-01", status: "DUE_TODAY" },
          { id: "insurance", title: "Insurance", amount: "100.00", type: "EXPENSE", category: "Bills", dueDate: "2026-12-15", status: "UPCOMING" },
        ]}
      />
    );

    expect(screen.getByText("Overdue")).toBeInTheDocument();
    expect(screen.getByText("Due today")).toBeInTheDocument();
    expect(screen.getByText("Upcoming")).toBeInTheDocument();
    expect(screen.getByText(/not necessarily been recorded as transactions/i)).toBeInTheDocument();
  });
});
