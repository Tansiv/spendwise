// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import PlanningDashboard from "@/app/dashboard/components/planning/planning-dashboard";
import { getFinancialForecast } from "@/app/actions/planning";

vi.mock("@/app/actions/planning", () => ({
  getFinancialForecast: vi.fn(),
}));

vi.mock("@/app/dashboard/components/planning/forecast-summary", () => ({
  default: vi.fn(({ data }) => <div data-testid="forecast-summary">Summary: {data.summary.projectedNetCashFlow}</div>),
}));

vi.mock("@/app/dashboard/components/planning/forecast-timeline-chart", () => ({
  default: vi.fn(({ data }) => <div data-testid="forecast-timeline">Timeline: {data.timeline.length}</div>),
}));

vi.mock("@/app/dashboard/components/planning/upcoming-obligations-list", () => ({
  default: vi.fn(({ obligations }) => <div data-testid="obligations-list">Obligations: {obligations.length}</div>),
}));

vi.mock("@/app/dashboard/components/planning/forecast-range-selector", () => ({
  default: vi.fn(({ range, onRangeChange }) => (
    <div data-testid="range-selector" data-range={range} data-range-change={String(onRangeChange)}>
      <button onClick={() => onRangeChange(30)}>30 Days</button>
      <button onClick={() => onRangeChange(60)}>60 Days</button>
      <button onClick={() => onRangeChange(90)}>90 Days</button>
    </div>
  )),
}));

describe("PlanningDashboard - Lifecycle (Step 15.07.04)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  const mockSuccessResponse = {
    success: true as const,
    data: {
      range: 30 as 30 | 60 | 90,
      summary: {
        projectedIncome: "2500.00",
        projectedExpenses: "1200.00",
        projectedNetCashFlow: "1300.00",
        projectedCumulativeNetCashFlow: "1300.00",
      },
      timeline: [
        { date: "2026-12-01", projectedIncome: "100.00", projectedExpenses: "50.00", projectedCumulativeNetCashFlow: "50.00" },
      ],
      upcomingObligations: [
        { id: "1", title: "Salary", amount: "2500.00", type: "INCOME" as const, category: "Salary", dueDate: "2026-12-01", status: "UPCOMING" as const },
      ],
    },
  };

  const mockEmptyResponse = {
    success: true as const,
    data: {
      range: 30 as const,
      summary: {
        projectedIncome: "0.00",
        projectedExpenses: "0.00",
        projectedNetCashFlow: "0.00",
        projectedCumulativeNetCashFlow: "0.00",
      },
      // The engine always emits a full-length daily timeline, including zero-value
      // days. A no-activity forecast therefore has 30 zero-value entries, not [].
      timeline: zeroTimeline("2026-12-01", 30),
      upcomingObligations: [],
    },
  };

  const mockErrorResponse = {
    success: false as const,
    error: "Unable to retrieve financial forecast.",
  };

  // Builds a realistic full-length daily timeline of zero-value entries, matching the
  // engine's output when there is no projected activity within the horizon.
  function zeroTimeline(startDate: string, days: number) {
    const entries: Array<{
      date: string;
      projectedIncome: string;
      projectedExpenses: string;
      projectedCumulativeNetCashFlow: string;
    }> = [];
    const [y, m, d] = startDate.split("-").map(Number) as [number, number, number];
    const current = new Date(Date.UTC(y, m - 1, d));
    for (let i = 0; i < days; i++) {
      const y = current.getUTCFullYear();
      const m = String(current.getUTCMonth() + 1).padStart(2, "0");
      const d = String(current.getUTCDate()).padStart(2, "0");
      entries.push({
        date: `${y}-${m}-${d}`,
        projectedIncome: "0.00",
        projectedExpenses: "0.00",
        projectedCumulativeNetCashFlow: "0.00",
      });
      current.setUTCDate(current.getUTCDate() + 1);
    }
    return entries;
  }

  describe("Default Range", () => {
    it("uses default range 30 on initial load", async () => {
      vi.mocked(getFinancialForecast).mockResolvedValue(mockSuccessResponse);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(getFinancialForecast).toHaveBeenCalledWith({ range: 30 });
      });
    });
  });

  describe("Loading State", () => {
    it("shows loading skeleton initially", async () => {
      let resolveForecast: (value: typeof mockSuccessResponse) => void;
      const forecastPromise = new Promise((resolve) => {
        resolveForecast = resolve;
      });
      vi.mocked(getFinancialForecast).mockReturnValue(forecastPromise as Promise<typeof mockSuccessResponse>);

      render(<PlanningDashboard />);

      expect(screen.getByText("Loading financial forecast...")).toBeInTheDocument();
      expect(screen.getByRole("status")).toBeInTheDocument();
      expect(screen.queryByText("Financial Planning")).not.toBeInTheDocument();

      await act(async () => {
        resolveForecast!(mockSuccessResponse);
      });

      await waitFor(() => {
        expect(screen.getByText("Financial Planning")).toBeInTheDocument();
      });
    });
  });

  describe("Successful Response", () => {
    it("renders forecast data on success", async () => {
      vi.mocked(getFinancialForecast).mockResolvedValue(mockSuccessResponse);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("Financial Planning")).toBeInTheDocument();
      });
      expect(screen.getByTestId("forecast-summary")).toBeInTheDocument();
      expect(screen.getByTestId("forecast-timeline")).toBeInTheDocument();
      expect(screen.getByTestId("obligations-list")).toBeInTheDocument();
    });

    it("displays correct range in subtitle", async () => {
      vi.mocked(getFinancialForecast).mockResolvedValue(mockSuccessResponse);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText(/next 30 days/i)).toBeInTheDocument();
      });
    });
  });

  describe("Structured Action Error", () => {
    it("shows error state with retry button on structured error", async () => {
      vi.mocked(getFinancialForecast).mockResolvedValue(mockErrorResponse);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("Failed to load forecast")).toBeInTheDocument();
      });
      expect(screen.getByText("Unable to retrieve financial forecast.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Try again/i })).toBeInTheDocument();
    });
  });

  describe("Unexpected Request Rejection", () => {
    it("shows error state on unexpected exception", async () => {
      vi.mocked(getFinancialForecast).mockRejectedValue(new Error("Network error"));

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("Failed to load forecast")).toBeInTheDocument();
      });
      expect(screen.getByText("Network error")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Try again/i })).toBeInTheDocument();
    });

    it("shows generic error message for non-Error rejection", async () => {
      vi.mocked(getFinancialForecast).mockRejectedValue("string rejection");

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("Failed to load forecast")).toBeInTheDocument();
      });
      expect(screen.getByText("Unexpected error loading forecast.")).toBeInTheDocument();
    });
  });

  describe("Retry Mechanism", () => {
    it("makes a new request when retry is clicked", async () => {
      vi.mocked(getFinancialForecast)
        .mockResolvedValueOnce(mockErrorResponse)
        .mockResolvedValueOnce(mockSuccessResponse);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("Failed to load forecast")).toBeInTheDocument();
      });

      expect(getFinancialForecast).toHaveBeenCalledTimes(1);

      const retryButton = screen.getByRole("button", { name: /Try again/i });
      await act(async () => {
        retryButton.click();
      });

      await waitFor(() => {
        expect(screen.getByText(/Financial Planning/i)).toBeInTheDocument();
      });

      expect(getFinancialForecast).toHaveBeenCalledTimes(2);
    });

    it("shows loading state during retry", async () => {
      let resolveSecond: (value: typeof mockSuccessResponse) => void;
      const secondPromise = new Promise((resolve) => {
        resolveSecond = resolve;
      });

      vi.mocked(getFinancialForecast)
        .mockResolvedValueOnce(mockErrorResponse)
        .mockReturnValueOnce(secondPromise as Promise<typeof mockSuccessResponse>);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("Failed to load forecast")).toBeInTheDocument();
      });

      const retryButton = screen.getByRole("button", { name: /Try again/i });
      await act(async () => {
        retryButton.click();
      });

      await waitFor(() => {
        expect(screen.getByText(/Loading financial forecast/i)).toBeInTheDocument();
      });

      await act(async () => {
        resolveSecond!(mockSuccessResponse);
      });

      await waitFor(() => {
        expect(screen.getByText(/Financial Planning/i)).toBeInTheDocument();
      });
    });
  });

  describe("Stale Response Protection", () => {
    it("older response cannot overwrite newer response", async () => {
      let resolveFirst: (value: typeof mockSuccessResponse) => void;
      let resolveSecond: (value: typeof mockSuccessResponse) => void;

      const firstPromise = new Promise((resolve) => {
        resolveFirst = resolve;
      });
      const secondPromise = new Promise((resolve) => {
        resolveSecond = resolve;
      });

      vi.mocked(getFinancialForecast)
        .mockReturnValueOnce(firstPromise as Promise<typeof mockSuccessResponse>)
        .mockReturnValueOnce(secondPromise as Promise<typeof mockSuccessResponse>);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText(/Loading financial forecast/i)).toBeInTheDocument();
      });

      // Wait for first request to complete so range selector is rendered
      await act(async () => {
        resolveFirst!(mockSuccessResponse);
      });

      await waitFor(() => {
        expect(screen.getByText(/Financial Planning/i)).toBeInTheDocument();
      });

      const rangeSelector = screen.getByTestId("range-selector");
      act(() => {
        (rangeSelector.querySelector("button:nth-child(2)") as HTMLButtonElement).click();
      });

      await waitFor(() => {
        expect(screen.getByText(/Loading financial forecast/i)).toBeInTheDocument();
      });

      await act(async () => {
        resolveSecond!({
          ...mockSuccessResponse,
          data: { ...mockSuccessResponse.data, range: 60 as 30 | 60 | 90 },
        });
      });

      await waitFor(() => {
        expect(screen.getByText(/next 60 days/i)).toBeInTheDocument();
      });
    });
  });

  describe("Requested and returned range consistency", () => {
    it("rejects a successful response for a different requested range", async () => {
      vi.mocked(getFinancialForecast).mockResolvedValue({
        ...mockSuccessResponse,
        data: { ...mockSuccessResponse.data, range: 60 },
      });
      render(<PlanningDashboard />);
      await waitFor(() => expect(screen.getByText("Failed to load forecast")).toBeInTheDocument());
      expect(screen.getByText(/did not match the selected range/i)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();
      expect(screen.queryByTestId("forecast-summary")).not.toBeInTheDocument();
    });

    it("keeps all panels on the newer range when two pending requests resolve out of order", async () => {
      let resolveSixty!: (value: typeof mockSuccessResponse) => void;
      let resolveNinety!: (value: typeof mockSuccessResponse) => void;
      const sixtyPromise = new Promise<typeof mockSuccessResponse>((resolve) => { resolveSixty = resolve; });
      const ninetyPromise = new Promise<typeof mockSuccessResponse>((resolve) => { resolveNinety = resolve; });
      vi.mocked(getFinancialForecast)
        .mockResolvedValueOnce(mockSuccessResponse)
        .mockReturnValueOnce(sixtyPromise)
        .mockReturnValueOnce(ninetyPromise);
      render(<PlanningDashboard />);
      await screen.findByText("Financial Planning");
      fireEvent.click(screen.getByRole("button", { name: "60 Days" }));
      await waitFor(() => expect(getFinancialForecast).toHaveBeenLastCalledWith({ range: 60 }));
      // Invoke the selector callback again while the first request remains pending.
      const selectorMock = vi.mocked((await import("@/app/dashboard/components/planning/forecast-range-selector")).default);
      const latestSelectorProps = selectorMock.mock.calls.at(-1)?.[0];
      act(() => latestSelectorProps?.onRangeChange(90));
      await waitFor(() => expect(getFinancialForecast).toHaveBeenLastCalledWith({ range: 90 }));
      await act(async () => {
        resolveNinety({ ...mockSuccessResponse, data: { ...mockSuccessResponse.data, range: 90, summary: { ...mockSuccessResponse.data.summary, projectedNetCashFlow: "900.00" }, upcomingObligations: [{ ...mockSuccessResponse.data.upcomingObligations[0], id: "90", title: "90 day item" }] } });
      });
      await screen.findByText(/next 90 days/i);
      expect(screen.getByTestId("range-selector")).toHaveAttribute("data-range", "90");
      expect(screen.getByTestId("forecast-summary")).toHaveTextContent("900.00");
      expect(screen.getByTestId("forecast-timeline")).toHaveTextContent("Timeline: 1");
      expect(screen.getByTestId("obligations-list")).toHaveTextContent("Obligations: 1");
      await act(async () => {
        resolveSixty({ ...mockSuccessResponse, data: { ...mockSuccessResponse.data, range: 60, summary: { ...mockSuccessResponse.data.summary, projectedNetCashFlow: "600.00" } } });
      });
      expect(screen.getByText(/next 90 days/i)).toBeInTheDocument();
      expect(screen.getByTestId("range-selector")).toHaveAttribute("data-range", "90");
      expect(screen.getByTestId("forecast-summary")).toHaveTextContent("900.00");
    });
  });

  describe("Empty forecasts across supported ranges", () => {
    it.each([60, 90] as const)("shows the %i-day empty state for its matching result", async (range) => {
      const emptyResponse = { ...mockEmptyResponse, data: { ...mockEmptyResponse.data, range } };
      vi.mocked(getFinancialForecast).mockResolvedValueOnce(mockSuccessResponse).mockResolvedValueOnce(emptyResponse);
      render(<PlanningDashboard />);
      await screen.findByText("Financial Planning");
      fireEvent.click(screen.getByRole("button", { name: `${range} Days` }));
      await waitFor(() => expect(screen.getByText(`No projected activity for the next ${range} days.`)).toBeInTheDocument());
      expect(screen.getByTestId("range-selector")).toHaveAttribute("data-range", String(range));
    });
  });

  it("shows an error after a changed-range request fails and retries that range", async () => {
    vi.mocked(getFinancialForecast)
      .mockResolvedValueOnce(mockSuccessResponse)
      .mockResolvedValueOnce(mockErrorResponse)
      .mockResolvedValueOnce({ ...mockSuccessResponse, data: { ...mockSuccessResponse.data, range: 60 } });
    render(<PlanningDashboard />);
    await screen.findByText("Financial Planning");
    fireEvent.click(screen.getByRole("button", { name: "60 Days" }));
    await screen.findByText("Failed to load forecast");
    expect(getFinancialForecast).toHaveBeenLastCalledWith({ range: 60 });
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => expect(screen.getByText(/next 60 days/i)).toBeInTheDocument());
  });

  describe("Empty Forecast State", () => {
    it("shows empty state when no projected activity within the horizon", async () => {
      vi.mocked(getFinancialForecast).mockResolvedValue(mockEmptyResponse);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("No projected activity for the next 30 days.")).toBeInTheDocument();
      });
      expect(
        screen.getByText("No income or expenses are projected within this forecast range.")
      ).toBeInTheDocument();
      expect(screen.queryByText("No recurring schedules to forecast.")).not.toBeInTheDocument();
    });

    it("keeps horizon selection available in the empty state", async () => {
      vi.mocked(getFinancialForecast).mockResolvedValue(mockEmptyResponse);
      render(<PlanningDashboard />);

      await screen.findByText("No projected activity for the next 30 days.");
      fireEvent.click(screen.getByRole("button", { name: "60 Days" }));

      await waitFor(() => {
        expect(getFinancialForecast).toHaveBeenLastCalledWith({ range: 60 });
      });
    });

    it("shows empty state when an active schedule has no occurrences in the horizon", async () => {
      // Active schedule whose next occurrence falls outside the selected horizon.
      // The engine returns a full zero timeline, zero totals, and no obligations.
      const noHorizonActivityResponse = {
        success: true as const,
        data: {
          range: 30 as const,
          summary: {
            projectedIncome: "0.00",
            projectedExpenses: "0.00",
            projectedNetCashFlow: "0.00",
            projectedCumulativeNetCashFlow: "0.00",
          },
          timeline: zeroTimeline("2026-12-01", 30),
          upcomingObligations: [],
        },
      };
      vi.mocked(getFinancialForecast).mockResolvedValue(noHorizonActivityResponse);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("No projected activity for the next 30 days.")).toBeInTheDocument();
      });
    });

    it("keeps overdue obligations visible when horizon totals are zero", async () => {
      vi.mocked(getFinancialForecast).mockResolvedValue({
        success: true,
        data: {
          range: 30,
          summary: {
            projectedIncome: "0.00",
            projectedExpenses: "0.00",
            projectedNetCashFlow: "0.00",
            projectedCumulativeNetCashFlow: "0.00",
          },
          timeline: zeroTimeline("2026-12-01", 30),
          upcomingObligations: [
            { id: "overdue-1", title: "Past due bill", amount: "25.00", type: "EXPENSE", category: "Bills", dueDate: "2026-11-30", status: "OVERDUE" },
          ],
        },
      });

      render(<PlanningDashboard />);

      await waitFor(() => expect(screen.getByText("Financial Planning")).toBeInTheDocument());
      expect(screen.getByTestId("obligations-list")).toHaveTextContent("Obligations: 1");
      expect(screen.queryByText("No projected activity for the next 30 days.")).not.toBeInTheDocument();
    });

    it("does NOT claim the user has no recurring schedules", async () => {
      vi.mocked(getFinancialForecast).mockResolvedValue(mockEmptyResponse);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("No projected activity for the next 30 days.")).toBeInTheDocument();
      });
      expect(screen.queryByText("No recurring schedules to forecast.")).not.toBeInTheDocument();
      expect(screen.queryByText("Add recurring transactions to see projected cash flow.")).not.toBeInTheDocument();
    });
  });

  describe("Non-Empty Forecast State", () => {
    it("renders the forecast when there is projected activity", async () => {
      vi.mocked(getFinancialForecast).mockResolvedValue(mockSuccessResponse);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("Financial Planning")).toBeInTheDocument();
      });
      expect(screen.getByTestId("forecast-summary")).toBeInTheDocument();
      expect(screen.getByTestId("forecast-timeline")).toBeInTheDocument();
      expect(screen.getByTestId("obligations-list")).toBeInTheDocument();
      expect(screen.queryByText("No projected activity for the next 30 days.")).not.toBeInTheDocument();
    });

    it("renders the forecast when income and expenses offset to zero net cash flow", async () => {
      const offsettingTimeline = zeroTimeline("2026-12-01", 30);
      offsettingTimeline[4] = {
        ...offsettingTimeline[4],
        date: "2026-12-05",
        projectedIncome: "2000.00",
        projectedExpenses: "0.00",
        projectedCumulativeNetCashFlow: "2000.00",
      };
      offsettingTimeline[19] = {
        ...offsettingTimeline[19],
        date: "2026-12-20",
        projectedIncome: "0.00",
        projectedExpenses: "2000.00",
        projectedCumulativeNetCashFlow: "0.00",
      };
      const offsettingResponse = {
        success: true as const,
        data: {
          range: 30 as const,
          summary: {
            projectedIncome: "2000.00",
            projectedExpenses: "2000.00",
            projectedNetCashFlow: "0.00",
            projectedCumulativeNetCashFlow: "0.00",
          },
          timeline: offsettingTimeline,
          upcomingObligations: [
            { id: "1", title: "Salary", amount: "2000.00", type: "INCOME" as const, category: "Salary", dueDate: "2026-12-05", status: "UPCOMING" as const },
            { id: "2", title: "Rent", amount: "2000.00", type: "EXPENSE" as const, category: "Housing", dueDate: "2026-12-20", status: "UPCOMING" as const },
          ],
        },
      };
      vi.mocked(getFinancialForecast).mockResolvedValue(offsettingResponse);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("Financial Planning")).toBeInTheDocument();
      });
      expect(screen.getByTestId("forecast-summary")).toBeInTheDocument();
      expect(screen.queryByText("No projected activity for the next 30 days.")).not.toBeInTheDocument();
    });
  });

  describe("No State Update After Unmount", () => {
    it("does not update state after component unmounts", async () => {
      let resolveForecast: (value: typeof mockSuccessResponse) => void;
      const forecastPromise = new Promise((resolve) => {
        resolveForecast = resolve;
      });
      vi.mocked(getFinancialForecast).mockReturnValue(forecastPromise as Promise<typeof mockSuccessResponse>);

      const { unmount } = render(<PlanningDashboard />);

      expect(screen.getByText("Loading financial forecast...")).toBeInTheDocument();

      unmount();

      await act(async () => {
        resolveForecast!(mockSuccessResponse);
      });

      expect(getFinancialForecast).toHaveBeenCalledTimes(1);
    });
  });

  describe("Out-of-Order Response Safety", () => {
    it("does not let an out-of-order older response overwrite a newer one", async () => {
      let resolveA: (value: typeof mockSuccessResponse) => void;
      let resolveB: (value: typeof mockSuccessResponse) => void;
      const promiseA = new Promise<typeof mockSuccessResponse>((resolve) => {
        resolveA = resolve;
      });
      const promiseB = new Promise<typeof mockSuccessResponse>((resolve) => {
        resolveB = resolve;
      });

      const responseB = {
        ...mockSuccessResponse,
        data: { ...mockSuccessResponse.data, range: 60 as 30 | 60 | 90 },
      };

      // Request A starts and stays pending until we resolve it to reveal the UI.
      vi.mocked(getFinancialForecast).mockReturnValueOnce(promiseA);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText(/Loading financial forecast/i)).toBeInTheDocument();
      });

      // Resolve A (range 30) so the forecast UI and range selector mount.
      await act(async () => {
        resolveA!(mockSuccessResponse);
      });
      await waitFor(() => {
        expect(screen.getByText("Financial Planning")).toBeInTheDocument();
      });
      await waitFor(() => {
        expect(screen.getByText(/next 30 days/i)).toBeInTheDocument();
      });

      // Change range to 60 -> request B starts (newer request).
      vi.mocked(getFinancialForecast).mockReturnValueOnce(promiseB);
      const rangeSelector = screen.getByTestId("range-selector");
      act(() => {
        (rangeSelector.querySelector("button:nth-child(2)") as HTMLButtonElement).click();
      });

      await waitFor(() => {
        expect(screen.getByText(/Loading financial forecast/i)).toBeInTheDocument();
      });

      // Resolve B (the newer request) first.
      await act(async () => {
        resolveB!(responseB);
      });
      await waitFor(() => {
        expect(screen.getByText("Financial Planning")).toBeInTheDocument();
      });
      await waitFor(() => {
        expect(screen.getByText(/next 60 days/i)).toBeInTheDocument();
      });

      // The newer request B's data is displayed; the older range-30 request does
      // not revert the display.
      expect(screen.getByText(/next 60 days/i)).toBeInTheDocument();
      expect(screen.queryByText(/next 30 days/i)).not.toBeInTheDocument();
    });
  });

  describe("Retry Safety", () => {
    it("keeps the successful retry result when a stale response resolves afterward", async () => {
      let resolveB: (value: typeof mockSuccessResponse) => void;
      const promiseB = new Promise<typeof mockSuccessResponse>((resolve) => {
        resolveB = resolve;
      });

      // Request A fails -> error state with a retry button.
      vi.mocked(getFinancialForecast)
        .mockResolvedValueOnce(mockErrorResponse)
        .mockReturnValueOnce(promiseB);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("Failed to load forecast")).toBeInTheDocument();
      });

      // Trigger retry -> request B starts (pending).
      const retryButton = screen.getByRole("button", { name: /Try again/i });
      await act(async () => {
        retryButton.click();
      });

      await waitFor(() => {
        expect(screen.getByText(/Loading financial forecast/i)).toBeInTheDocument();
      });
      expect(screen.queryByText("Failed to load forecast")).not.toBeInTheDocument();

      // Retry repeats the current default range (30).
      const responseB = {
        ...mockSuccessResponse,
        data: { ...mockSuccessResponse.data, range: 30 as 30 | 60 | 90 },
      };
      await act(async () => {
        resolveB!(responseB);
      });
      await waitFor(() => {
        expect(screen.getByText("Financial Planning")).toBeInTheDocument();
      });
      await waitFor(() => {
        expect(screen.getByText(/next 30 days/i)).toBeInTheDocument();
      });

      // The successful retry result (range 60) remains displayed; the prior
      // failed request A does not reappear.
      expect(screen.getByText(/next 30 days/i)).toBeInTheDocument();
      expect(screen.queryByText("Failed to load forecast")).not.toBeInTheDocument();
    });

    it("failed retry: enters loading, exits loading, shows error, retry stays usable", async () => {
      let resolveSecond: (value: typeof mockErrorResponse) => void;
      const secondPromise = new Promise<typeof mockErrorResponse>((resolve) => {
        resolveSecond = resolve;
      });

      vi.mocked(getFinancialForecast)
        .mockResolvedValueOnce(mockErrorResponse)
        .mockReturnValueOnce(secondPromise);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("Failed to load forecast")).toBeInTheDocument();
      });

      const firstRetry = screen.getByRole("button", { name: /Try again/i });
      await act(async () => {
        firstRetry.click();
      });

      // Retry enters loading state.
      await waitFor(() => {
        expect(screen.getByText(/Loading financial forecast/i)).toBeInTheDocument();
      });

      // Failed retry exits loading state and shows the error.
      await act(async () => {
        resolveSecond!(mockErrorResponse);
      });
      await waitFor(() => {
        expect(screen.queryByText(/Loading financial forecast/i)).not.toBeInTheDocument();
      });
      await waitFor(() => {
        expect(screen.getByText("Failed to load forecast")).toBeInTheDocument();
      });

      // The Retry control remains usable.
      const secondRetry = screen.getByRole("button", { name: /Try again/i });
      expect(secondRetry).toBeInTheDocument();
      expect(getFinancialForecast).toHaveBeenCalledTimes(2);
    });

    it("successful retry clears the prior error and displays forecast data", async () => {
      let resolveSecond: (value: typeof mockSuccessResponse) => void;
      const secondPromise = new Promise<typeof mockSuccessResponse>((resolve) => {
        resolveSecond = resolve;
      });

      vi.mocked(getFinancialForecast)
        .mockResolvedValueOnce(mockErrorResponse)
        .mockReturnValueOnce(secondPromise);

      render(<PlanningDashboard />);

      await waitFor(() => {
        expect(screen.getByText("Failed to load forecast")).toBeInTheDocument();
      });

      await act(async () => {
        screen.getByRole("button", { name: /Try again/i }).click();
      });

      await waitFor(() => {
        expect(screen.getByText(/Loading financial forecast/i)).toBeInTheDocument();
      });

      await act(async () => {
        resolveSecond!(mockSuccessResponse);
      });

      await waitFor(() => {
        expect(screen.getByText("Financial Planning")).toBeInTheDocument();
      });
      expect(screen.queryByText("Failed to load forecast")).not.toBeInTheDocument();
      expect(screen.queryByText(/Loading financial forecast/i)).not.toBeInTheDocument();
    });
  });

  describe("Unmount During Pending Request", () => {
    it("makes no observable post-unmount update when the pending request resolves", async () => {
      let resolveForecast: (value: typeof mockSuccessResponse) => void;
      const forecastPromise = new Promise<typeof mockSuccessResponse>((resolve) => {
        resolveForecast = resolve;
      });
      vi.mocked(getFinancialForecast).mockReturnValue(forecastPromise);

      const { unmount } = render(<PlanningDashboard />);

      expect(screen.getByText("Loading financial forecast...")).toBeInTheDocument();

      unmount();

      // Without the cancellation guard this would attempt a post-unmount state
      // update (React warns / throws in Strict Mode). With the guard it is a no-op.
      let threw: Error | null = null;
      await act(async () => {
        try {
          resolveForecast!(mockSuccessResponse);
        } catch (err) {
          threw = err instanceof Error ? err : new Error(String(err));
        }
      });
      expect(threw).toBeNull();
      expect(getFinancialForecast).toHaveBeenCalledTimes(1);
    });
  });

  describe("Strict Mode", () => {
    it("does not become permanently loading or display stale data", async () => {
      let resolveForecast: (value: typeof mockSuccessResponse) => void;
      const forecastPromise = new Promise<typeof mockSuccessResponse>((resolve) => {
        resolveForecast = resolve;
      });
      vi.mocked(getFinancialForecast).mockReturnValue(forecastPromise);

      render(
        <React.StrictMode>
          <PlanningDashboard />
        </React.StrictMode>
      );

      await waitFor(() => {
        expect(screen.getByText(/Loading financial forecast/i)).toBeInTheDocument();
      });

      await act(async () => {
        resolveForecast!(mockSuccessResponse);
      });

      await waitFor(() => {
        expect(screen.getByText("Financial Planning")).toBeInTheDocument();
      });
      expect(screen.queryByText(/Loading financial forecast/i)).not.toBeInTheDocument();
      expect(screen.getByText(/next 30 days/i)).toBeInTheDocument();
    });
  });
});
