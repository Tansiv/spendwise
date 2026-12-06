import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOrCreateUser: vi.fn(),
  findUnique: vi.fn(),
  aggregate: vi.fn(),
  findMany: vi.fn(),
  groupBy: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getOrCreateUser: mocks.getOrCreateUser,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: mocks.findUnique,
    },
    transaction: {
      aggregate: mocks.aggregate,
      findMany: mocks.findMany,
      groupBy: mocks.groupBy,
    },
  },
}));

import {
  getCategoryBreakdown,
  getFinancialSummary,
  getMonthlyCashFlow,
  getSpendingTrends,
} from "../../app/actions/analytics";

describe("analytics Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getOrCreateUser.mockResolvedValue({ id: "user_owner", currency: "USD" });
  });

  describe("authentication & validation", () => {
    it("preserves sign-in redirect when unauthenticated", async () => {
      const redirectError = { digest: "NEXT_REDIRECT;replace;/sign-in;307;" };
      mocks.getOrCreateUser.mockRejectedValue(redirectError);

      await expect(getFinancialSummary({ range: "30d" })).rejects.toBe(redirectError);
    });

    it("returns structured error for invalid range input", async () => {
      const result = await getFinancialSummary({ range: "invalid" });
      expect(result.success).toBe(false);
      expect(mocks.aggregate).not.toHaveBeenCalled();
    });
  });

  describe("getFinancialSummary", () => {
    it("calculates totals, net cash flow, and savings rate correctly using Decimal", async () => {
      mocks.findUnique.mockResolvedValue({ currency: "EUR" });
      mocks.aggregate
        .mockResolvedValueOnce({ _sum: { amount: new Prisma.Decimal("5000.00") } }) // income
        .mockResolvedValueOnce({ _sum: { amount: new Prisma.Decimal("3000.00") } }); // expense

      const result = await getFinancialSummary({ range: "30d" });

      expect(result).toEqual({
        success: true,
        data: {
          totalIncome: "5000.00",
          totalExpenses: "3000.00",
          netCashFlow: "2000.00",
          savingsRate: 40,
          currency: "EUR",
        },
      });

      expect(mocks.aggregate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: "user_owner", type: "income" }),
        })
      );
    });

    it("handles zero income correctly with null savings rate", async () => {
      mocks.findUnique.mockResolvedValue({ currency: "USD" });
      mocks.aggregate
        .mockResolvedValueOnce({ _sum: { amount: null } })
        .mockResolvedValueOnce({ _sum: { amount: new Prisma.Decimal("150.00") } });

      const result = await getFinancialSummary({ range: "30d" });

      expect(result).toEqual({
        success: true,
        data: {
          totalIncome: "0.00",
          totalExpenses: "150.00",
          netCashFlow: "-150.00",
          savingsRate: null,
          currency: "USD",
        },
      });
    });
  });

  describe("getMonthlyCashFlow", () => {
    it("groups transactions by month and fills missing months", async () => {
      mocks.findMany.mockResolvedValue([
        {
          type: "income",
          amount: new Prisma.Decimal("4000.00"),
          date: new Date("2026-11-15T00:00:00.000Z"),
        },
      ]);

      const result = await getMonthlyCashFlow({ range: "3m" });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.length).toBe(3);
        expect(result.data[0]).toHaveProperty("month");
        expect(result.data[0]).toHaveProperty("income");
        expect(result.data[0]).toHaveProperty("expenses");
        expect(result.data[0]).toHaveProperty("netCashFlow");
      }
    });
  });

  describe("getCategoryBreakdown", () => {
    it("uses groupBy and calculates percentages correctly", async () => {
      mocks.groupBy.mockResolvedValue([
        { category: "Food", _sum: { amount: new Prisma.Decimal("300.00") } },
        { category: "Rent", _sum: { amount: new Prisma.Decimal("700.00") } },
      ]);

      const result = await getCategoryBreakdown({ range: "30d" });

      expect(result).toEqual({
        success: true,
        data: [
          { category: "Food", total: "300.00", percentage: 30 },
          { category: "Rent", total: "700.00", percentage: 70 },
        ],
      });

      expect(mocks.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          by: ["category"],
          where: expect.objectContaining({ userId: "user_owner", type: "expense" }),
        })
      );
    });
  });

  describe("getSpendingTrends", () => {
    it("returns daily spending trends for 30d range", async () => {
      mocks.findMany.mockResolvedValue([
        {
          amount: new Prisma.Decimal("50.00"),
          date: new Date("2026-12-01T00:00:00.000Z"),
        },
      ]);

      const result = await getSpendingTrends({ range: "30d" });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.length).toBe(30);
      }
    });
  });
});
