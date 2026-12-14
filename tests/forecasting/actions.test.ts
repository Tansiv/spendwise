import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Prisma } from "@prisma/client";
import { getFinancialForecast } from "@/app/actions/planning";
import { getOrCreateUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const mocks = vi.hoisted(() => ({
  getOrCreateUser: vi.fn(),
  schedulesFindMany: vi.fn(),
  occurrencesFindMany: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getOrCreateUser: mocks.getOrCreateUser,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: (operation: unknown, options: unknown) => mocks.transaction(operation, options),
    recurringTransaction: {
      findMany: mocks.schedulesFindMany,
    },
    recurringTransactionOccurrence: {
      findMany: mocks.occurrencesFindMany,
    },
  },
}));

describe("Planning Server Actions (Step 15.07.03)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.transaction.mockImplementation((operation: unknown) =>
      (operation as (tx: unknown) => unknown)({
        recurringTransaction: { findMany: mocks.schedulesFindMany },
        recurringTransactionOccurrence: { findMany: mocks.occurrencesFindMany },
      })
    );
    // Use fixed reference date for deterministic tests
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns authentication error when user lookup fails", async () => {
    vi.mocked(getOrCreateUser).mockRejectedValueOnce(new Error("Auth failed"));

    const res = await getFinancialForecast({ range: 30 });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toContain("Unable to connect");
    }
  });

  it("validates forecast range input", async () => {
    vi.mocked(getOrCreateUser).mockResolvedValueOnce({
      id: "user_1",
      clerkUserId: "clerk_1",
      currency: "USD",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await getFinancialForecast({ range: 45 });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toBe("Invalid forecast range.");
    }
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(prisma.recurringTransaction.findMany).not.toHaveBeenCalled();
    expect(prisma.recurringTransactionOccurrence.findMany).not.toHaveBeenCalled();
  });

  it("successfully returns financial forecast data for valid input", async () => {
    vi.mocked(getOrCreateUser).mockResolvedValueOnce({
      id: "user_1",
      clerkUserId: "clerk_1",
      currency: "USD",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    vi.mocked(prisma.recurringTransaction.findMany).mockResolvedValueOnce([
      {
        id: "sch-1",
        userId: "user_1",
        title: "Salary",
        amount: new Prisma.Decimal("2500.00"),
        type: "INCOME",
        category: "Salary",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2020-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        endDate: null,
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    // Mock occurrence query - returns empty array (no existing occurrences)
    vi.mocked(prisma.recurringTransactionOccurrence.findMany).mockResolvedValueOnce([]);

    const res = await getFinancialForecast({ range: 30 });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.range).toBe(30);
      expect(res.data.summary.projectedIncome).toBe("2500.00");
      expect(res.data.upcomingObligations.length).toBeGreaterThan(0);
    }

    expect(prisma.recurringTransactionOccurrence.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            {
              recurringTransactionId: "sch-1",
              occurrenceDate: {
                gte: new Date("2026-12-01T00:00:00.000Z"),
                lte: new Date("2026-12-30T00:00:00.000Z"),
              },
            },
          ],
        },
      })
    );
    expect(mocks.transaction).toHaveBeenCalledWith(
      expect.any(Function),
      { isolationLevel: "RepeatableRead" }
    );
  });
});
