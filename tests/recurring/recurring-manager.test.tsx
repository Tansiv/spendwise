// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import RecurringManager from "@/app/dashboard/components/recurring/recurring-manager";

const actions = vi.hoisted(() => ({
  cancelRecurringSchedule: vi.fn(),
  createRecurringSchedule: vi.fn(),
  generateRecurringTransactions: vi.fn(),
  getRecurringSchedules: vi.fn(),
  getUpcomingRecurringPayments: vi.fn(),
  pauseRecurringSchedule: vi.fn(),
  resumeRecurringSchedule: vi.fn(),
  updateRecurringSchedule: vi.fn(),
}));

vi.mock("@/app/actions/recurring", () => actions);

const schedule = {
  id: "schedule-1", title: "Rent", amount: "900.00", type: "EXPENSE" as const,
  category: "Housing", frequency: "MONTHLY" as const, interval: 1,
  startDate: "2026-01-01", nextRunAt: "2026-12-01", endDate: null,
  status: "ACTIVE" as const, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("RecurringManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    actions.getRecurringSchedules.mockResolvedValue({ success: true, data: { schedules: [schedule], pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 } } });
    actions.getUpcomingRecurringPayments.mockResolvedValue({ success: true, data: [{ id: "schedule-1", title: "Rent", amount: "900.00", type: "EXPENSE", category: "Housing", frequency: "MONTHLY", dueDate: "2026-12-01" }] });
    actions.generateRecurringTransactions.mockResolvedValue({ success: true, data: { generatedCount: 1, generatedTransactions: [] } });
    actions.pauseRecurringSchedule.mockResolvedValue({ success: true, data: { id: "schedule-1", status: "PAUSED" } });
    vi.stubGlobal("confirm", vi.fn(() => true));
  });

  it("shows schedules and clearly labeled upcoming projections", async () => {
    render(<RecurringManager currency="USD" />);
    expect(await screen.findByRole("heading", { name: "Rent" })).toBeInTheDocument();
    expect(screen.getByText("Upcoming, next 90 days")).toBeInTheDocument();
    expect(screen.getByText("Expected schedule dates; not yet recorded transactions.")).toBeInTheDocument();
  });

  it("lets the user create a schedule through the existing action", async () => {
    actions.createRecurringSchedule.mockResolvedValue({ success: true, data: schedule });
    render(<RecurringManager currency="USD" />);
    fireEvent.click(await screen.findByRole("button", { name: /add schedule/i }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Internet" } });
    fireEvent.change(screen.getByLabelText("Amount"), { target: { value: "50.00" } });
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: "Utilities" } });
    fireEvent.click(screen.getByRole("button", { name: /create schedule/i }));
    await waitFor(() => expect(actions.createRecurringSchedule).toHaveBeenCalledWith(expect.objectContaining({ title: "Internet", amount: "50.00", category: "Utilities" })));
  });

  it("reports the result of request-driven generation", async () => {
    render(<RecurringManager currency="USD" />);
    fireEvent.click(await screen.findByRole("button", { name: /generate due/i }));
    expect(await screen.findByText("1 transaction generated.")).toBeInTheDocument();
    expect(actions.generateRecurringTransactions).toHaveBeenCalledWith({});
  });
});
