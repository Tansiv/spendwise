import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOrCreateUser: vi.fn(),
  findMany: vi.fn(),
  findFirst: vi.fn(),
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getOrCreateUser: mocks.getOrCreateUser,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    budget: {
      findMany: mocks.findMany,
      findFirst: mocks.findFirst,
      findUnique: mocks.findUnique,
      create: mocks.create,
      update: mocks.update,
      delete: mocks.delete,
    },
    transaction: {
      findMany: mocks.findMany,
    },
  },
}));

import {
  getBudgets,
  createBudget,
  updateBudget,
  deleteBudget,
} from "../../app/actions/budgets";

describe("Budget Server Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getOrCreateUser.mockResolvedValue({ id: "user_owner" });
  });

  describe("authentication & security", () => {
    it("preserves sign-in redirect when unauthenticated", async () => {
      const redirectError = { digest: "NEXT_REDIRECT;replace;/sign-in;307;" };
      mocks.getOrCreateUser.mockRejectedValue(redirectError);

      await expect(getBudgets()).rejects.toBe(redirectError);
    });

    it("returns structured error when unauthenticated in createBudget", async () => {
      mocks.getOrCreateUser.mockResolvedValue(null);
      const result = await createBudget({
        category: "Food",
        amount: "300.00",
        month: 1,
        year: 2026,
      });
      expect(result.success).toBe(false);
    });
  });

  describe("getBudgets", () => {
    it("calculates spent, remaining, and percentage correctly using Decimal", async () => {
      mocks.findMany
        .mockResolvedValueOnce([
          {
            id: "budget_1",
            userId: "user_owner",
            category: "Food",
            amount: new Prisma.Decimal("500.00"),
            month: 6,
            year: 2026,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ]) // budgets
        .mockResolvedValueOnce([
          { category: "Food", amount: new Prisma.Decimal("450.00") },
        ]); // transactions

      const result = await getBudgets({ month: 6, year: 2026 });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.length).toBe(1);
        expect(result.data[0]).toEqual(
          expect.objectContaining({
            category: "Food",
            amount: "500.00",
            spent: "450.00",
            remaining: "50.00",
            percentage: 90,
            status: "warning",
          })
        );
      }
    });

    it("preserves negative remaining balance when budget is exceeded", async () => {
      mocks.findMany
        .mockResolvedValueOnce([
          {
            id: "budget_2",
            userId: "user_owner",
            category: "Dining",
            amount: new Prisma.Decimal("200.00"),
            month: 6,
            year: 2026,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ])
        .mockResolvedValueOnce([
          { category: "Dining", amount: new Prisma.Decimal("250.00") },
        ]);

      const result = await getBudgets({ month: 6, year: 2026 });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data[0]).toEqual(
          expect.objectContaining({
            amount: "200.00",
            spent: "250.00",
            remaining: "-50.00",
            percentage: 125,
            status: "exceeded",
          })
        );
      }
    });
  });

  describe("createBudget", () => {
    it("prevents duplicate budgets for same user, category, month, and year", async () => {
      mocks.findFirst.mockResolvedValue({ id: "existing_budget" });

      const result = await createBudget({
        category: "Food",
        amount: "300.00",
        month: 6,
        year: 2026,
      });

      expect(result.success).toBe(false);
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("returns friendly duplicate error when create throws Prisma P2002", async () => {
      mocks.findFirst.mockResolvedValue(null);
      mocks.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
          code: "P2002",
          clientVersion: "test",
        })
      );

      const result = await createBudget({
        category: "Food",
        amount: "300.00",
        month: 6,
        year: 2026,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.toLowerCase()).toContain("already exists");
        expect(result.error).not.toContain("Unique constraint");
      }
    });

    it("successfully creates a valid budget", async () => {
      mocks.findFirst.mockResolvedValue(null);
      mocks.create.mockResolvedValue({
        id: "new_budget",
        userId: "user_owner",
        category: "Food",
        amount: new Prisma.Decimal("300.00"),
        month: 6,
        year: 2026,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await createBudget({
        category: "Food",
        amount: "300.00",
        month: 6,
        year: 2026,
      });

      expect(result.success).toBe(true);
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: "user_owner",
            category: "Food",
            month: 6,
            year: 2026,
          }),
        })
      );
    });
  });

  describe("updateBudget & deleteBudget ownership enforcement", () => {
    it("returns friendly duplicate error when update throws Prisma P2002", async () => {
      mocks.findUnique.mockResolvedValue({
        id: "budget_1",
        userId: "user_owner",
      });
      mocks.findFirst.mockResolvedValue(null);
      mocks.update.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
          code: "P2002",
          clientVersion: "test",
        })
      );

      const result = await updateBudget("budget_1", {
        category: "Food",
        amount: "400.00",
        month: 6,
        year: 2026,
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.toLowerCase()).toContain("already exists");
      }
      if (!result.success) {
        expect(result.error).not.toContain("Unique constraint");
      }
    });

    it("rejects updating a budget owned by another user", async () => {
      mocks.findUnique.mockResolvedValue({
        id: "budget_other",
        userId: "user_other",
      });

      const result = await updateBudget("budget_other", {
        category: "Food",
        amount: "400.00",
        month: 6,
        year: 2026,
      });

      expect(result.success).toBe(false);
      expect(mocks.update).not.toHaveBeenCalled();
    });

    it("rejects deleting a budget owned by another user", async () => {
      mocks.findUnique.mockResolvedValue({
        id: "budget_other",
        userId: "user_other",
      });

      const result = await deleteBudget("budget_other");

      expect(result.success).toBe(false);
      expect(mocks.delete).not.toHaveBeenCalled();
    });
    it("calculates exact 80% threshold (warning) correctly", async () => {
      mocks.findMany
        .mockResolvedValueOnce([
          {
            id: "budget_80",
            userId: "user_owner",
            category: "Utilities",
            amount: new Prisma.Decimal("500.00"),
            month: 7,
            year: 2026,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ])
        .mockResolvedValueOnce([
          { category: "Utilities", amount: new Prisma.Decimal("400.00") },
        ]);

      const result = await getBudgets({ month: 7, year: 2026 });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data[0]).toEqual(
          expect.objectContaining({
            amount: "500.00",
            spent: "400.00",
            remaining: "100.00",
            percentage: 80,
            status: "warning",
          })
        );
      }
    });

    it("calculates exact 100% threshold (exceeded) correctly", async () => {
      mocks.findMany
        .mockResolvedValueOnce([
          {
            id: "budget_100",
            userId: "user_owner",
            category: "Groceries",
            amount: new Prisma.Decimal("500.00"),
            month: 7,
            year: 2026,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ])
        .mockResolvedValueOnce([
          { category: "Groceries", amount: new Prisma.Decimal("500.00") },
        ]);

      const result = await getBudgets({ month: 7, year: 2026 });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data[0]).toEqual(
          expect.objectContaining({
            amount: "500.00",
            spent: "500.00",
            remaining: "0.00",
            percentage: 100,
            status: "exceeded",
          })
        );
      }
    });

    it("handles yearly budgets (month = 0) across date boundaries correctly", async () => {
      mocks.findMany
        .mockResolvedValueOnce([
          {
            id: "budget_yearly",
            userId: "user_owner",
            category: "Travel",
            amount: new Prisma.Decimal("12000.00"),
            month: 0,
            year: 2026,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ])
        .mockResolvedValueOnce([
          { category: "Travel", amount: new Prisma.Decimal("3000.00") },
        ]);

      const result = await getBudgets({ month: 0, year: 2026 });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.length).toBe(1);
        expect(result.data[0]).toEqual(
          expect.objectContaining({
            month: 0,
            year: 2026,
            amount: "12000.00",
            spent: "3000.00",
            remaining: "9000.00",
            percentage: 25,
            status: "normal",
          })
        );
      }
    });

  });
});
