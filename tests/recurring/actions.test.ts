import { Prisma } from "@prisma/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOrCreateUser: vi.fn(),
  findMany: vi.fn(),
  findUnique: vi.fn(),
  count: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  executeRaw: vi.fn(),
  deleteMany: vi.fn(),
  queryRaw: vi.fn(),
}));

const generationMocks = vi.hoisted(() => ({
  generateDueRecurringTransactionsForUser: vi.fn(),
}));

const nextCacheMocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
}));

const prismaMock = vi.hoisted(() => ({
  recurringTransaction: {
    findMany: mocks.findMany,
    findUnique: mocks.findUnique,
    count: mocks.count,
    create: mocks.create,
    update: mocks.update,
  },
  recurringTransactionOccurrence: {
    deleteMany: mocks.deleteMany,
  },
  $executeRaw: mocks.executeRaw,
  $queryRaw: mocks.queryRaw,
  $transaction: vi.fn(async (cb) => {
    if (typeof cb === "function") {
      return cb(prismaMock);
    }
    return Promise.all(cb);
  }),
}));

vi.mock("@/lib/auth", () => ({
  getOrCreateUser: mocks.getOrCreateUser,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: prismaMock,
}));

vi.mock("@/lib/recurrence/generation-service", () => ({
  generateDueRecurringTransactionsForUser: generationMocks.generateDueRecurringTransactionsForUser,
}));

vi.mock("next/cache", () => ({
  revalidatePath: nextCacheMocks.revalidatePath,
}));

import { generateOccurrencesInRange } from "@/lib/recurrence/recurrence-engine";

import {
  createRecurringSchedule,
  getRecurringSchedules,
  updateRecurringSchedule,
  pauseRecurringSchedule,
  resumeRecurringSchedule,
  cancelRecurringSchedule,
  generateRecurringTransactions,
  getUpcomingRecurringPayments,
} from "../../app/actions/recurring";


describe("Recurring Transaction Server Actions (Step 15.05.01)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getOrCreateUser.mockResolvedValue({ id: "user_owner" });
  });

  describe("Authentication & Security", () => {
    it("preserves sign-in redirect when unauthenticated in getRecurringSchedules", async () => {
      const redirectError = { digest: "NEXT_REDIRECT;replace;/sign-in;307;" };
      mocks.getOrCreateUser.mockRejectedValue(redirectError);

      await expect(getRecurringSchedules()).rejects.toBe(redirectError);
    });

    it("returns structured error when unauthenticated in createRecurringSchedule", async () => {
      mocks.getOrCreateUser.mockResolvedValue(null);
      const result = await createRecurringSchedule({
        title: "Rent",
        amount: "1200.00",
        type: "EXPENSE",
        category: "Housing",
        frequency: "MONTHLY",
        interval: 1,
        startDate: "2026-06-01",
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("Unable to connect");
      }
    });
  });

  describe("createRecurringSchedule", () => {
    it("successfully creates an ACTIVE recurring schedule with valid inputs", async () => {
      const mockCreatedRecord = {
        id: "sch_1",
        userId: "user_owner",
        title: "Netflix",
        amount: new Prisma.Decimal("15.99"),
        type: "EXPENSE",
        category: "Subscriptions",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-06-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-06-01T00:00:00.000Z"),
        endDate: null,
        status: "ACTIVE",
        createdAt: new Date("2026-05-01T00:00:00.000Z"),
        updatedAt: new Date("2026-05-01T00:00:00.000Z"),
      };

      mocks.create.mockResolvedValue(mockCreatedRecord);

      const result = await createRecurringSchedule({
        title: "Netflix",
        amount: "15.99",
        type: "EXPENSE",
        category: "Subscriptions",
        frequency: "MONTHLY",
        interval: 1,
        startDate: "2026-06-01",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe("sch_1");
        expect(result.data.amount).toBe("15.99");
        expect(result.data.status).toBe("ACTIVE");
      }
      expect(mocks.create).toHaveBeenCalledTimes(1);
    });

    it("returns validation field errors when input is invalid", async () => {
      const result = await createRecurringSchedule({
        title: "",
        amount: "-5.00",
        type: "INVALID",
        category: "",
        frequency: "DAILY",
        interval: 0,
        startDate: "invalid-date",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.fieldErrors).toBeDefined();
      }
    });

    it("rejects creation when no eligible occurrence exists in date range", async () => {
      mocks.create.mockResolvedValue({ id: "sch_x" });

      const result = await createRecurringSchedule({
        title: "Expired Subscription",
        amount: "10.00",
        type: "EXPENSE",
        category: "Subscriptions",
        frequency: "MONTHLY",
        interval: 1,
        startDate: "2026-01-01",
        endDate: "2026-03-31",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("No eligible occurrence");
      }
      expect(mocks.create).not.toHaveBeenCalled();
    });
  });

  describe("getRecurringSchedules", () => {
    it("returns schedules and pagination metadata scoped to user", async () => {
      const mockSchedules = [
        {
          id: "sch_1",
          userId: "user_owner",
          title: "Rent",
          amount: new Prisma.Decimal("1200.00"),
          type: "EXPENSE",
          category: "Housing",
          frequency: "MONTHLY",
          interval: 1,
          startDate: new Date("2026-06-01T00:00:00.000Z"),
          nextRunAt: new Date("2026-06-01T00:00:00.000Z"),
          endDate: null,
          status: "ACTIVE",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mocks.findMany.mockResolvedValue(mockSchedules);
      mocks.count.mockResolvedValue(1);

      const result = await getRecurringSchedules({ page: 1, pageSize: 10 });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.schedules).toHaveLength(1);
        expect(result.data.pagination.total).toBe(1);
        expect(result.data.pagination.totalPages).toBe(1);
      }
      expect(mocks.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: "user_owner" }),
          orderBy: [{ nextRunAt: "asc" }, { id: "asc" }],
        })
      );
    });
  });


  describe("updateRecurringSchedule", () => {
    it("successfully updates allowed fields and cleans up pending occurrences on endDate change", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Internet",
        amount: new Prisma.Decimal("60.00"),
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-06-01T00:00:00.000Z"),
        endDate: null,
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.findUnique.mockResolvedValue(mockExisting);
      mocks.update.mockResolvedValue({ ...mockExisting, title: "Fiber Internet" });
      mocks.deleteMany.mockResolvedValue({ count: 2 });
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);

      const result = await updateRecurringSchedule({
        id: "sch_1",
        title: "Fiber Internet",
        endDate: "2026-12-31",
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe("sch_1");
      }
      expect(mocks.queryRaw).toHaveBeenCalled();
      expect(mocks.deleteMany).toHaveBeenCalled();
    });

    it("rejects updates to cancelled schedules", async () => {
      const mockCancelled = {
        id: "sch_1",
        userId: "user_owner",
        title: "Old Subscription",
        amount: new Prisma.Decimal("10.00"),
        type: "EXPENSE",
        category: "Subs",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2025-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2025-02-01T00:00:00.000Z"),
        endDate: null,
        status: "CANCELLED",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.findUnique.mockResolvedValue(mockCancelled);
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);

      const result = await updateRecurringSchedule({
        id: "sch_1",
        title: "Updated Title",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("cancelled");
      }
    });

    it("rejects update when schedule does not belong to user or is not found", async () => {
      mocks.findUnique.mockResolvedValue(null);

      const result = await updateRecurringSchedule({
        id: "sch_other",
        title: "Hacked",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("not found");
      }
    });

    it("uses $queryRaw (not $executeRaw) for row locking", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Test",
        amount: new Prisma.Decimal("10.00"),
        type: "EXPENSE",
        category: "Test",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-06-01T00:00:00.000Z"),
        endDate: null,
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);
      mocks.update.mockResolvedValue(mockExisting);

      await updateRecurringSchedule({
        id: "sch_1",
        title: "Updated",
      });

      expect(mocks.queryRaw).toHaveBeenCalled();
      expect(mocks.executeRaw).not.toHaveBeenCalled();
    });

    it("does not proceed when row lock returns no rows", async () => {
      mocks.queryRaw.mockResolvedValue([]);

      const result = await updateRecurringSchedule({
        id: "sch_missing",
        title: "Should not update",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("not found or access denied");
      }
      expect(mocks.findUnique).not.toHaveBeenCalled();
      expect(mocks.update).not.toHaveBeenCalled();
    });

    it("excludes linked transactions from pending occurrence cleanup", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Internet",
        amount: new Prisma.Decimal("60.00"),
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-06-01T00:00:00.000Z"),
        endDate: null,
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);
      mocks.update.mockResolvedValue({ ...mockExisting, endDate: new Date("2026-12-31T00:00:00.000Z") });
      mocks.deleteMany.mockResolvedValue({ count: 0 });

      const result = await updateRecurringSchedule({
        id: "sch_1",
        endDate: "2026-12-31",
      });

      expect(result.success).toBe(true);
      expect(mocks.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            transaction: null,
          }),
        })
      );
    });

    it("does not recalculate nextRunAt when endDate is removed", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Internet",
        amount: new Prisma.Decimal("60.00"),
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-03-01T00:00:00.000Z"),
        endDate: new Date("2026-03-31T00:00:00.000Z"),
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);
      mocks.update.mockResolvedValue({ ...mockExisting, endDate: null });

      const result = await updateRecurringSchedule({
        id: "sch_1",
        endDate: null,
      });

      expect(result.success).toBe(true);
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall.data.endDate).toBeNull();
      // nextRunAt must NOT be recalculated when endDate is removed,
      // so catch-up generation can process overdue occurrences.
      expect(updateCall.data.nextRunAt).toBeUndefined();
    });

    it("does not auto-cancel when endDate is in the past with no future occurrence", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Expired",
        amount: new Prisma.Decimal("10.00"),
        type: "EXPENSE",
        category: "Subs",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-06-01T00:00:00.000Z"),
        endDate: new Date("2026-03-31T00:00:00.000Z"),
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);
      mocks.update.mockResolvedValue({ ...mockExisting, endDate: new Date("2026-03-31T00:00:00.000Z") });

      const result = await updateRecurringSchedule({
        id: "sch_1",
        endDate: "2026-03-31",
      });

      expect(result.success).toBe(true);
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall.data.status).toBeUndefined();
    });

    it("scenario A: removing endDate preserves nextRunAt for catch-up of overdue occurrences", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Expired Subscription",
        amount: new Prisma.Decimal("10.00"),
        type: "EXPENSE",
        category: "Subs",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-03-01T00:00:00.000Z"),
        endDate: new Date("2026-03-31T00:00:00.000Z"),
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);
      mocks.update.mockResolvedValue({ ...mockExisting, endDate: null });

      const result = await updateRecurringSchedule({
        id: "sch_1",
        endDate: null,
      });

      expect(result.success).toBe(true);
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall.data.endDate).toBeNull();
      expect(updateCall.data.nextRunAt).toBeUndefined();
    });

    it("scenario B: extending endDate does not advance nextRunAt past overdue occurrences", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Internet",
        amount: new Prisma.Decimal("60.00"),
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-03-01T00:00:00.000Z"),
        endDate: new Date("2026-03-31T00:00:00.000Z"),
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);
      mocks.update.mockResolvedValue({ ...mockExisting, endDate: new Date("2026-12-31T00:00:00.000Z") });

      const result = await updateRecurringSchedule({
        id: "sch_1",
        endDate: "2026-12-31",
      });

      expect(result.success).toBe(true);
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall.data.endDate).toEqual(new Date("2026-12-31T00:00:00.000Z"));
      expect(updateCall.data.nextRunAt).toBeUndefined();
    });

    it("scenario C: shortening endDate removes only future pending occurrences, preserves overdue eligible work", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Internet",
        amount: new Prisma.Decimal("60.00"),
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-06-01T00:00:00.000Z"),
        endDate: new Date("2026-09-30T00:00:00.000Z"),
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);
      mocks.update.mockResolvedValue({ ...mockExisting, endDate: new Date("2026-06-30T00:00:00.000Z") });
      mocks.deleteMany.mockResolvedValue({ count: 1 });

      const result = await updateRecurringSchedule({
        id: "sch_1",
        endDate: "2026-06-30",
      });

      expect(result.success).toBe(true);
      expect(mocks.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            recurringTransactionId: "sch_1",
            status: "PENDING",
            occurrenceDate: { gt: new Date("2026-06-30T00:00:00.000Z") },
            transaction: null,
          }),
        })
      );
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall.data.nextRunAt).toBeUndefined();
    });

    it("scenario D: end date in the past does not auto-cancel or discard eligible overdue work", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Expired",
        amount: new Prisma.Decimal("10.00"),
        type: "EXPENSE",
        category: "Subs",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-02-01T00:00:00.000Z"),
        endDate: new Date("2026-03-31T00:00:00.000Z"),
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);
      mocks.update.mockResolvedValue({ ...mockExisting, endDate: new Date("2026-02-28T00:00:00.000Z") });

      const result = await updateRecurringSchedule({
        id: "sch_1",
        endDate: "2026-02-28",
      });

      expect(result.success).toBe(true);
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall.data.status).toBeUndefined();
      expect(updateCall.data.nextRunAt).toBeUndefined();
      expect(mocks.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            occurrenceDate: { gt: new Date("2026-02-28T00:00:00.000Z") },
            transaction: null,
          }),
        })
      );
    });

    it("scenario E: extending end date when nextRunAt is in the future produces a valid result", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Internet",
        amount: new Prisma.Decimal("60.00"),
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2027-01-01T00:00:00.000Z"),
        endDate: new Date("2027-01-31T00:00:00.000Z"),
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);
      mocks.update.mockResolvedValue({ ...mockExisting, endDate: new Date("2027-06-30T00:00:00.000Z"), nextRunAt: new Date("2027-01-01T00:00:00.000Z") });

      const result = await updateRecurringSchedule({
        id: "sch_1",
        endDate: "2027-06-30",
      });

      expect(result.success).toBe(true);
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall.data.endDate).toEqual(new Date("2027-06-30T00:00:00.000Z"));
      expect(updateCall.data.nextRunAt).toEqual(new Date("2027-01-01T00:00:00.000Z"));
    });

    it("scenario F: shortening end date when nextRunAt is in the future does not leave an invalid schedule", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Internet",
        amount: new Prisma.Decimal("60.00"),
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2027-01-01T00:00:00.000Z"),
        endDate: new Date("2027-06-30T00:00:00.000Z"),
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);
      mocks.update.mockResolvedValue({ ...mockExisting, endDate: new Date("2027-03-31T00:00:00.000Z"), nextRunAt: new Date("2027-01-01T00:00:00.000Z") });

      const result = await updateRecurringSchedule({
        id: "sch_1",
        endDate: "2027-03-31",
      });

      expect(result.success).toBe(true);
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall.data.endDate).toEqual(new Date("2027-03-31T00:00:00.000Z"));
      expect(updateCall.data.nextRunAt).toEqual(new Date("2027-01-01T00:00:00.000Z"));
    });

    it("scenario G: setting end date before overdue nextRunAt returns an error", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Internet",
        amount: new Prisma.Decimal("60.00"),
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-06-01T00:00:00.000Z"),
        endDate: new Date("2026-09-30T00:00:00.000Z"),
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);

      const result = await updateRecurringSchedule({
        id: "sch_1",
        endDate: "2026-05-31",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("Cannot set end date before the next due occurrence");
      }
      expect(mocks.update).not.toHaveBeenCalled();
    });

    it("scenario H: shortening end date when nextRunAt is in the future and no valid occurrence remains returns an error", async () => {
      const mockExisting = {
        id: "sch_1",
        userId: "user_owner",
        title: "Internet",
        amount: new Prisma.Decimal("60.00"),
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-01T00:00:00.000Z"),
        nextRunAt: new Date("2027-01-01T00:00:00.000Z"),
        endDate: new Date("2027-06-30T00:00:00.000Z"),
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockExisting);

      const result = await updateRecurringSchedule({
        id: "sch_1",
        endDate: "2026-12-31",
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("The new end date leaves no valid future occurrences");
      }
      expect(mocks.update).not.toHaveBeenCalled();
    });
  });
});

describe("Recurring Schedule Lifecycle Actions (Step 15.05.02)", () => {
  const mockActive = {
    id: "sch_1",
    userId: "user_owner",
    title: "Internet",
    amount: new Prisma.Decimal("60.00"),
    type: "EXPENSE",
    category: "Utilities",
    frequency: "MONTHLY",
    interval: 1,
    startDate: new Date("2026-01-01T00:00:00.000Z"),
    nextRunAt: new Date("2026-06-01T00:00:00.000Z"),
    endDate: null,
    status: "ACTIVE",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockPaused = {
    ...mockActive,
    status: "PAUSED",
  };

  const mockCancelled = {
    ...mockActive,
    status: "CANCELLED",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getOrCreateUser.mockResolvedValue({ id: "user_owner" });
  });

  describe("pauseRecurringSchedule", () => {
    it("transitions an ACTIVE schedule to PAUSED", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockActive);
      mocks.update.mockResolvedValue({ ...mockActive, status: "PAUSED" });

      const result = await pauseRecurringSchedule({ id: "sch_1", status: "PAUSED" });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe("sch_1");
        expect(result.data.status).toBe("PAUSED");
      }
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall).toEqual({ where: { id: "sch_1" }, data: { status: "PAUSED" } });
      expect(mocks.deleteMany).not.toHaveBeenCalled();
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("rejects pausing an already PAUSED schedule", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockPaused);

      const result = await pauseRecurringSchedule({ id: "sch_1", status: "PAUSED" });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("active");
      }
      expect(mocks.update).not.toHaveBeenCalled();
    });

    it("rejects pausing a CANCELLED schedule", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockCancelled);

      const result = await pauseRecurringSchedule({ id: "sch_1", status: "PAUSED" });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("cancelled");
      }
      expect(mocks.update).not.toHaveBeenCalled();
    });
  });

  describe("resumeRecurringSchedule", () => {
    it("transitions a PAUSED schedule to ACTIVE", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockPaused);
      mocks.update.mockResolvedValue({ ...mockPaused, status: "ACTIVE" });

      const result = await resumeRecurringSchedule({ id: "sch_1", status: "ACTIVE" });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe("sch_1");
        expect(result.data.status).toBe("ACTIVE");
      }
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall).toEqual({ where: { id: "sch_1" }, data: { status: "ACTIVE" } });
      expect(mocks.deleteMany).not.toHaveBeenCalled();
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("rejects resuming an already ACTIVE schedule", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockActive);

      const result = await resumeRecurringSchedule({ id: "sch_1", status: "ACTIVE" });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("paused");
      }
      expect(mocks.update).not.toHaveBeenCalled();
    });

    it("rejects resuming a CANCELLED schedule", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockCancelled);

      const result = await resumeRecurringSchedule({ id: "sch_1", status: "ACTIVE" });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("cancelled");
      }
      expect(mocks.update).not.toHaveBeenCalled();
    });
  });

  describe("cancelRecurringSchedule", () => {
    it("transitions an ACTIVE schedule to CANCELLED", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockActive);
      mocks.update.mockResolvedValue({ ...mockActive, status: "CANCELLED" });

      const result = await cancelRecurringSchedule({ id: "sch_1", status: "CANCELLED" });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe("sch_1");
        expect(result.data.status).toBe("CANCELLED");
      }
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall).toEqual({ where: { id: "sch_1" }, data: { status: "CANCELLED" } });
      expect(mocks.deleteMany).not.toHaveBeenCalled();
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("transitions a PAUSED schedule to CANCELLED", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockPaused);
      mocks.update.mockResolvedValue({ ...mockPaused, status: "CANCELLED" });

      const result = await cancelRecurringSchedule({ id: "sch_1", status: "CANCELLED" });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.status).toBe("CANCELLED");
      }
      expect(mocks.deleteMany).not.toHaveBeenCalled();
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("rejects cancelling an already CANCELLED schedule", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockCancelled);

      const result = await cancelRecurringSchedule({ id: "sch_1", status: "CANCELLED" });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("cancelled");
      }
      expect(mocks.update).not.toHaveBeenCalled();
    });
  });

  describe("Lifecycle security and transactions", () => {
    it("rejects when the schedule is missing", async () => {
      mocks.queryRaw.mockResolvedValue([]);

      const result = await pauseRecurringSchedule({ id: "sch_missing", status: "PAUSED" });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("not found");
      }
      expect(mocks.findUnique).not.toHaveBeenCalled();
      expect(mocks.update).not.toHaveBeenCalled();
    });

    it("rejects when the schedule belongs to another user", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue({ ...mockActive, userId: "user_other" });

      const result = await pauseRecurringSchedule({ id: "sch_1", status: "PAUSED" });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("not found");
      }
      expect(mocks.update).not.toHaveBeenCalled();
    });

    it("rejects invalid input", async () => {
      const missingId = await pauseRecurringSchedule({});
      expect(missingId.success).toBe(false);
      if (!missingId.success) {
        expect(missingId.fieldErrors).toBeDefined();
      }

      const invalidStatus = await pauseRecurringSchedule({ id: "sch_1", status: "ARCHIVED" });
      expect(invalidStatus.success).toBe(false);
    });

    it("executes the row lock before the status mutation", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockPaused);
      mocks.update.mockResolvedValue({ ...mockPaused, status: "ACTIVE" });

      await resumeRecurringSchedule({ id: "sch_1", status: "ACTIVE" });

      expect(mocks.queryRaw).toHaveBeenCalled();
      expect(mocks.queryRaw).toHaveBeenCalledBefore(mocks.update);
      const lockCall = mocks.queryRaw.mock.calls[0][0];
      expect(String(lockCall)).toContain("FOR UPDATE");
      expect(String(lockCall)).toContain('"userId"');
    });

    it("re-reads the schedule status inside the transaction after locking", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockActive);
      mocks.update.mockResolvedValue({ ...mockActive, status: "PAUSED" });

      const result = await pauseRecurringSchedule({ id: "sch_1", status: "PAUSED" });

      expect(result.success).toBe(true);
      expect(mocks.findUnique).toHaveBeenCalled();
      expect(mocks.queryRaw).toHaveBeenCalledBefore(mocks.findUnique);
      expect(mocks.findUnique).toHaveBeenCalledBefore(mocks.update);
    });

    it("does not mutate the database on a failed transition", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockPaused);

      const result = await pauseRecurringSchedule({ id: "sch_1", status: "PAUSED" });

      expect(result.success).toBe(false);
      expect(mocks.update).not.toHaveBeenCalled();
      expect(mocks.deleteMany).not.toHaveBeenCalled();
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("leaves occurrence and transaction history untouched on success", async () => {
      mocks.queryRaw.mockResolvedValue([{ id: "sch_1" }]);
      mocks.findUnique.mockResolvedValue(mockActive);
      mocks.update.mockResolvedValue({ ...mockActive, status: "PAUSED" });

      const result = await pauseRecurringSchedule({ id: "sch_1", status: "PAUSED" });

      expect(result.success).toBe(true);
      const updateCall = mocks.update.mock.calls[0][0];
      expect(updateCall.data).toEqual({ status: "PAUSED" });
      expect(updateCall.data.nextRunAt).toBeUndefined();
      expect(mocks.deleteMany).not.toHaveBeenCalled();
      expect(mocks.create).not.toHaveBeenCalled();
    });

    it("preserves sign-in redirect when unauthenticated", async () => {
      const redirectError = { digest: "NEXT_REDIRECT;replace;/sign-in;307;" };
      mocks.getOrCreateUser.mockRejectedValue(redirectError);

      await expect(pauseRecurringSchedule({ id: "sch_1", status: "PAUSED" })).rejects.toBe(
        redirectError
      );
    });

    it("returns a structured error when the user cannot be resolved", async () => {
      mocks.getOrCreateUser.mockResolvedValue(null);

      const result = await pauseRecurringSchedule({ id: "sch_1", status: "PAUSED" });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("Unable to connect");
      }
    });
  });
});

describe("Recurring Generation Action (Step 15.05.03)", () => {
  const SERVER_MAX_BATCH_SIZE = 50;
  const SERVER_MAX_TOTAL_OCCURRENCES = 100;
  const today = new Date().toISOString().split("T")[0];

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getOrCreateUser.mockResolvedValue({ id: "user_owner" });
    generationMocks.generateDueRecurringTransactionsForUser.mockResolvedValue({
      generatedCount: 0,
      generatedTransactions: [],
    });
    nextCacheMocks.revalidatePath.mockClear();
  });

  it("passes the authenticated user ID to the generation service", async () => {
    await generateRecurringTransactions({});

    expect(generationMocks.generateDueRecurringTransactionsForUser).toHaveBeenCalledTimes(1);
    const [userId] = generationMocks.generateDueRecurringTransactionsForUser.mock.calls[0];
    expect(userId).toBe("user_owner");
  });

  it("derives the reference date server-side", async () => {
    await generateRecurringTransactions({});

    const [, referenceDate] = generationMocks.generateDueRecurringTransactionsForUser.mock.calls[0];
    expect(referenceDate).toBe(today);
  });

  it("ignores a client-supplied targetDate", async () => {
    await generateRecurringTransactions({ targetDate: "2020-01-01" });

    const [, referenceDate] = generationMocks.generateDueRecurringTransactionsForUser.mock.calls[0];
    expect(referenceDate).toBe(today);
    expect(referenceDate).not.toBe("2020-01-01");
  });

  it("enforces server-side batch and occurrence limits", async () => {
    await generateRecurringTransactions({ targetDate: "2026-01-01" });

    const [, , maxBatchSize, maxTotalOccurrences] =
      generationMocks.generateDueRecurringTransactionsForUser.mock.calls[0];
    expect(maxBatchSize).toBe(SERVER_MAX_BATCH_SIZE);
    expect(maxTotalOccurrences).toBe(SERVER_MAX_TOTAL_OCCURRENCES);
  });

  it("calls the generation service exactly once", async () => {
    await generateRecurringTransactions({});

    expect(generationMocks.generateDueRecurringTransactionsForUser).toHaveBeenCalledTimes(1);
  });

  it("returns the generation result shape on success", async () => {
    const expected = {
      generatedCount: 2,
      generatedTransactions: [
        { id: "t1", title: "Rent", amount: "1200.00", date: "2026-06-01" },
      ],
    };
    generationMocks.generateDueRecurringTransactionsForUser.mockResolvedValue(expected);

    const result = await generateRecurringTransactions({});

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(expected);
      expect(result.data.generatedCount).toBe(2);
      expect(result.data.generatedTransactions).toHaveLength(1);
    }
  });

  it("does not revalidate when no transactions are generated", async () => {
    generationMocks.generateDueRecurringTransactionsForUser.mockResolvedValue({
      generatedCount: 0,
      generatedTransactions: [],
    });

    await generateRecurringTransactions({});

    expect(nextCacheMocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("revalidates dashboard when transactions are generated", async () => {
    generationMocks.generateDueRecurringTransactionsForUser.mockResolvedValue({
      generatedCount: 1,
      generatedTransactions: [],
    });

    await generateRecurringTransactions({});

    expect(nextCacheMocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
  });

  it("propagates sign-in redirect when unauthenticated", async () => {
    const redirectError = { digest: "NEXT_REDIRECT;replace;/sign-in;307;" };
    mocks.getOrCreateUser.mockRejectedValue(redirectError);

    await expect(generateRecurringTransactions({})).rejects.toBe(redirectError);
    expect(generationMocks.generateDueRecurringTransactionsForUser).not.toHaveBeenCalled();
  });

  it("returns a structured error when the generation service fails", async () => {
    generationMocks.generateDueRecurringTransactionsForUser.mockRejectedValue(
      new Error("boom")
    );

    const result = await generateRecurringTransactions({});

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("Unable to generate");
    }
    expect(nextCacheMocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("handles invalid input according to the schema contract", async () => {
    const result = await generateRecurringTransactions({ targetDate: 123 });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors).toBeDefined();
    }
    expect(generationMocks.generateDueRecurringTransactionsForUser).not.toHaveBeenCalled();
  });

  it("scopes generation to the authenticated user only", async () => {
    await generateRecurringTransactions({});

    const [userId] = generationMocks.generateDueRecurringTransactionsForUser.mock.calls[0];
    expect(userId).toBe("user_owner");
    expect(userId).not.toBe("user_other");
  });
});

describe("Upcoming Recurring Payments (Step 15.05.04)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T00:00:00Z"));
    vi.clearAllMocks();
    mocks.getOrCreateUser.mockResolvedValue({ id: "user_owner" });
    nextCacheMocks.revalidatePath.mockClear();
    generationMocks.generateDueRecurringTransactionsForUser.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const referenceDate = "2026-06-15";
  const rangeEnd = "2026-09-13"; // referenceDate + 90 days

  function upcomingSchedule(overrides: {
    id?: string;
    title?: string;
    amount?: string;
    type?: "INCOME" | "EXPENSE";
    category?: string;
    frequency?: "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "YEARLY";
    interval?: number;
    startDate?: Date;
    nextRunAt?: Date;
    endDate?: Date | null;
    status?: "ACTIVE" | "PAUSED" | "CANCELLED";
  } = {}): Record<string, unknown> {
    const start = overrides.startDate ?? new Date(Date.UTC(2026, 0, 1));
    return {
      id: overrides.id ?? "sch_up_1",
      userId: "user_owner",
      title: overrides.title ?? "Subscription",
      amount: new Prisma.Decimal(overrides.amount ?? "10.00"),
      type: overrides.type ?? "EXPENSE",
      category: overrides.category ?? "Subs",
      frequency: overrides.frequency ?? "MONTHLY",
      interval: overrides.interval ?? 1,
      startDate: start,
      nextRunAt: overrides.nextRunAt ?? start,
      endDate: overrides.endDate ?? null,
      status: overrides.status ?? "ACTIVE",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  function expectedDatesFor(schedule: Record<string, unknown>): string[] {
    const rule = {
      startDate: schedule.startDate as Date,
      frequency: schedule.frequency as "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "YEARLY",
      interval: schedule.interval as number,
      endDate: (schedule.endDate as Date | null) ?? undefined,
      status: schedule.status as "ACTIVE",
    };
    return generateOccurrencesInRange(rule, referenceDate, rangeEnd);
  }

  describe("Authentication & user scoping", () => {
    it("propagates sign-in redirect when unauthenticated", async () => {
      const redirectError = { digest: "NEXT_REDIRECT;replace;/sign-in;307;" };
      mocks.getOrCreateUser.mockRejectedValue(redirectError);

      await expect(getUpcomingRecurringPayments({})).rejects.toBe(redirectError);
      expect(mocks.findMany).not.toHaveBeenCalled();
    });

    it("returns a structured error when the user cannot be resolved", async () => {
      mocks.getOrCreateUser.mockResolvedValue(null);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("Unable to connect");
      }
      expect(mocks.findMany).not.toHaveBeenCalled();
    });

    it("scopes the schedule query to the authenticated user", async () => {
      mocks.findMany.mockResolvedValue([]);

      await getUpcomingRecurringPayments({});

      expect(mocks.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ userId: "user_owner", status: "ACTIVE" }),
        })
      );
    });
  });

  describe("Status filtering", () => {
    it("includes only ACTIVE schedules and excludes PAUSED and CANCELLED", async () => {
      const active = upcomingSchedule({ id: "sch_a", frequency: "MONTHLY", startDate: new Date(Date.UTC(2026, 5, 20)) });
      const paused = upcomingSchedule({ id: "sch_b", status: "PAUSED", frequency: "MONTHLY", startDate: new Date(Date.UTC(2026, 5, 20)) });
      const cancelled = upcomingSchedule({ id: "sch_c", status: "CANCELLED", frequency: "MONTHLY", startDate: new Date(Date.UTC(2026, 5, 20)) });

      mocks.findMany.mockResolvedValue([active, paused, cancelled]);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(true);
      if (result.success) {
        const ids = result.data.map((p) => p.id);
        expect(ids).toContain("sch_a");
        expect(ids).not.toContain("sch_b");
        expect(ids).not.toContain("sch_c");
      }
    });

    it("does not create or update occurrences or transactions", async () => {
      mocks.findMany.mockResolvedValue([upcomingSchedule({ frequency: "MONTHLY", startDate: new Date(Date.UTC(2026, 5, 20)) })]);

      await getUpcomingRecurringPayments({});

      expect(mocks.create).not.toHaveBeenCalled();
      expect(mocks.update).not.toHaveBeenCalled();
      expect(mocks.deleteMany).not.toHaveBeenCalled();
    });

    it("does not invoke the generation service", async () => {
      mocks.findMany.mockResolvedValue([]);

      await getUpcomingRecurringPayments({});

      expect(generationMocks.generateDueRecurringTransactionsForUser).not.toHaveBeenCalled();
    });
  });

  describe("Date calculation (real recurrence engine)", () => {
    it("computes correct weekly dates", async () => {
      const schedule = upcomingSchedule({
        id: "sch_weekly",
        frequency: "WEEKLY",
        interval: 1,
        startDate: new Date(Date.UTC(2026, 0, 1)),
      });
      mocks.findMany.mockResolvedValue([schedule]);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(true);
      if (result.success) {
        const weekly = result.data.filter((p) => p.id === "sch_weekly");
        expect(weekly.map((p) => p.dueDate)).toEqual(expectedDatesFor(schedule));
      }
    });

    it("computes correct biweekly dates", async () => {
      const schedule = upcomingSchedule({
        id: "sch_biweekly",
        frequency: "BIWEEKLY",
        interval: 1,
        startDate: new Date(Date.UTC(2026, 0, 1)),
      });
      mocks.findMany.mockResolvedValue([schedule]);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(true);
      if (result.success) {
        const biweekly = result.data.filter((p) => p.id === "sch_biweekly");
        expect(biweekly.map((p) => p.dueDate)).toEqual(expectedDatesFor(schedule));
      }
    });

    it("computes correct monthly anchor-day behavior", async () => {
      const schedule = upcomingSchedule({
        id: "sch_monthly",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date(Date.UTC(2026, 0, 31)), // Jan 31
      });
      mocks.findMany.mockResolvedValue([schedule]);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(true);
      if (result.success) {
        const monthly = result.data.filter((p) => p.id === "sch_monthly");
        expect(monthly.map((p) => p.dueDate)).toEqual(expectedDatesFor(schedule));
      }
    });

    it("computes correct yearly and leap-year behavior", async () => {
      const schedule = upcomingSchedule({
        id: "sch_yearly",
        frequency: "YEARLY",
        interval: 1,
        startDate: new Date(Date.UTC(2024, 1, 29)), // Feb 29 leap year anchor
      });
      mocks.findMany.mockResolvedValue([schedule]);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(true);
      if (result.success) {
        const yearly = result.data.filter((p) => p.id === "sch_yearly");
        expect(yearly.map((p) => p.dueDate)).toEqual(expectedDatesFor(schedule));
        // Leap-year anchor Feb 29 adjusts to Feb 28 in non-leap target years.
        const leapRule = {
          startDate: new Date(Date.UTC(2024, 1, 29)),
          frequency: "YEARLY" as const,
          interval: 1 as const,
          endDate: undefined,
          status: "ACTIVE" as const,
        };
        const leapDates = generateOccurrencesInRange(
          leapRule,
          "2026-02-01",
          "2026-03-01"
        );
        expect(leapDates).toContain("2026-02-28");
      }
    });

    it("respects start-date and end-date boundaries", async () => {
      const beforeRange = upcomingSchedule({
        id: "sch_before",
        frequency: "WEEKLY",
        startDate: new Date(Date.UTC(2026, 0, 1)),
        endDate: new Date(Date.UTC(2026, 0, 31)), // ends before reference date
      });
      const inRange = upcomingSchedule({
        id: "sch_inrange",
        frequency: "WEEKLY",
        startDate: new Date(Date.UTC(2026, 5, 20)), // Jun 20
      });

      mocks.findMany.mockResolvedValue([beforeRange, inRange]);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.map((p) => p.id)).not.toContain("sch_before");
        expect(result.data.map((p) => p.id)).toContain("sch_inrange");
      }
    });
  });

  describe("Reference date & input", () => {
    it("uses a server-derived reference date and cannot be backdated by client input", async () => {
      const schedule = upcomingSchedule({
        id: "sch_nobackdate",
        frequency: "WEEKLY",
        startDate: new Date(Date.UTC(2026, 0, 1)),
        endDate: new Date(Date.UTC(2026, 0, 31)), // entirely before server today
      });
      mocks.findMany.mockResolvedValue([schedule]);

      // Even if a client attempted to supply a past date, the schema has no date field
      // and the reference date is derived server-side.
      const result = await getUpcomingRecurringPayments({ page: 1, pageSize: 10, status: "ACTIVE" });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.map((p) => p.id)).not.toContain("sch_nobackdate");
      }
    });

    it("does not revalidate any path (read-only action)", async () => {
      mocks.findMany.mockResolvedValue([]);

      await getUpcomingRecurringPayments({});

      expect(nextCacheMocks.revalidatePath).not.toHaveBeenCalled();
    });
  });

  describe("Serialization & ordering", () => {
    it("serializes Decimal amounts as strings", async () => {
      const schedule = upcomingSchedule({
        id: "sch_amount",
        amount: "1234.50",
        frequency: "MONTHLY",
        startDate: new Date(Date.UTC(2026, 5, 20)),
      });
      mocks.findMany.mockResolvedValue([schedule]);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data[0]?.amount).toBe("1234.5");
        expect(typeof result.data[0]?.amount).toBe("string");
      }
    });

    it("serializes dates as canonical date-only strings", async () => {
      const schedule = upcomingSchedule({
        id: "sch_date",
        frequency: "MONTHLY",
        startDate: new Date(Date.UTC(2026, 5, 20)),
      });
      mocks.findMany.mockResolvedValue([schedule]);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(true);
      if (result.success) {
        expect(/^\d{4}-\d{2}-\d{2}$/.test(result.data[0]?.dueDate ?? "")).toBe(true);
      }
    });

    it("sorts by due date ascending with deterministic id tie-breaker", async () => {
      const first = upcomingSchedule({
        id: "sch_z",
        frequency: "MONTHLY",
        startDate: new Date(Date.UTC(2026, 5, 20)),
      });
      const second = upcomingSchedule({
        id: "sch_a",
        frequency: "MONTHLY",
        startDate: new Date(Date.UTC(2026, 5, 20)),
      });
      mocks.findMany.mockResolvedValue([first, second]);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(true);
      if (result.success) {
        const dueDates = result.data.map((p) => p.dueDate);
        const sorted = [...dueDates].sort();
        expect(dueDates).toEqual(sorted);
        const sameDay = result.data.filter((p) => p.dueDate === "2026-06-20");
        const ids = sameDay.map((p) => p.id);
        expect(ids).toEqual([...ids].sort());
      }
    });

    it("applies a bounded result limit", async () => {
      const schedules: Record<string, unknown>[] = [];
      for (let i = 0; i < 40; i++) {
        schedules.push(
          upcomingSchedule({
            id: `sch_bound_${i}`,
            frequency: "WEEKLY",
            startDate: new Date(Date.UTC(2026, 0, 1)),
          })
        );
      }
      mocks.findMany.mockResolvedValue(schedules);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.length).toBeLessThanOrEqual(100);
      }
    });

    it("returns an empty result when there are no active schedules", async () => {
      mocks.findMany.mockResolvedValue([]);

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual([]);
      }
    });

    it("returns a structured error on database or engine failure", async () => {
      mocks.findMany.mockRejectedValue(new Error("db down"));

      const result = await getUpcomingRecurringPayments({});

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toContain("Unable to retrieve upcoming");
      }
      expect(nextCacheMocks.revalidatePath).not.toHaveBeenCalled();
    });

    it("handles invalid input according to the schema contract", async () => {
      const result = await getUpcomingRecurringPayments({ frequency: "DAILY" });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.fieldErrors).toBeDefined();
      }
      expect(mocks.findMany).not.toHaveBeenCalled();
    });
  });
});

describe("Recurring Actions Security Audit (Step 15.05.05)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getOrCreateUser.mockResolvedValue({ id: "user_owner" });
    nextCacheMocks.revalidatePath.mockClear();
    generationMocks.generateDueRecurringTransactionsForUser.mockClear();
  });

  const crossUserActive = {
    id: "sch_cross",
    userId: "user_other",
    title: "Victim Subscription",
    amount: new Prisma.Decimal("50.00"),
    type: "EXPENSE",
    category: "Subs",
    frequency: "MONTHLY",
    interval: 1,
    startDate: new Date(Date.UTC(2026, 0, 1)),
    nextRunAt: new Date(Date.UTC(2026, 5, 20)),
    endDate: null,
    status: "ACTIVE",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  it("rejects cross-user update attempt", async () => {
    mocks.queryRaw.mockResolvedValue([{ id: "sch_cross" }]);
    mocks.findUnique.mockResolvedValue(crossUserActive);

    const result = await updateRecurringSchedule({
      id: "sch_cross",
      title: "Hacked Title",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("not found");
    }
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects cross-user lifecycle transition attempt", async () => {
    mocks.queryRaw.mockResolvedValue([{ id: "sch_cross" }]);
    mocks.findUnique.mockResolvedValue(crossUserActive);

    const result = await pauseRecurringSchedule({ id: "sch_cross", status: "PAUSED" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("not found");
    }
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("scopes list query to authenticated user", async () => {
    mocks.findMany.mockResolvedValue([]);
    mocks.count.mockResolvedValue(0);

    await getRecurringSchedules({});

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: "user_owner" }),
      })
    );
  });

  it("scopes upcoming payments query to authenticated user and excludes non-active", async () => {
    mocks.findMany.mockResolvedValue([]);

    await getUpcomingRecurringPayments({});

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: "user_owner", status: "ACTIVE" }),
      })
    );
  });

  it("restricts generation to authenticated user's local ID", async () => {
    await generateRecurringTransactions({});

    const [userId] = generationMocks.generateDueRecurringTransactionsForUser.mock.calls[0];
    expect(userId).toBe("user_owner");
    expect(userId).not.toBe("user_other");
  });

  it("rejects invalid status transition without mutation", async () => {
    mocks.queryRaw.mockResolvedValue([{ id: "sch_cross" }]);
    mocks.findUnique.mockResolvedValue({ ...crossUserActive, userId: "user_owner", status: "CANCELLED" });

    const result = await resumeRecurringSchedule({ id: "sch_cross", status: "ACTIVE" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("cancelled");
    }
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects malformed input per schema contract", async () => {
    const result = await updateRecurringSchedule({ id: 123, title: "x" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors).toBeDefined();
    }
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("rejects attempts to inject protected fields via strict schema", async () => {
    mocks.queryRaw.mockResolvedValue([{ id: "sch_cross" }]);

    const result = await updateRecurringSchedule({
      id: "sch_cross",
      title: "x",
      userId: "user_other",
      status: "CANCELLED",
      nextRunAt: "2026-01-01",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors).toBeDefined();
    }
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("does not mutate on rejected requests", async () => {
    mocks.queryRaw.mockResolvedValue([]);

    const result = await cancelRecurringSchedule({ id: "sch_missing", status: "CANCELLED" });

    expect(result.success).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.deleteMany).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("returns safe operational error without leaking internals", async () => {
    generationMocks.generateDueRecurringTransactionsForUser.mockRejectedValue(
      new Error("P2003 foreign key constraint failed on table RecurringTransaction")
    );

    const result = await generateRecurringTransactions({});

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).not.toContain("P2003");
      expect(result.error).not.toContain("foreign key");
      expect(result.error).toContain("Unable to generate");
    }
  });

  it("propagates authentication redirect rather than converting to action error", async () => {
    const redirectError = { digest: "NEXT_REDIRECT;replace;/sign-in;307;" };
    mocks.getOrCreateUser.mockRejectedValue(redirectError);

    await expect(getRecurringSchedules({})).rejects.toBe(redirectError);
  });
});
