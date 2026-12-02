import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getOrCreateUser: vi.fn(),
  revalidatePath: vi.fn(),
  create: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
  updateMany: vi.fn(),
  deleteMany: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
  getOrCreateUser: mocks.getOrCreateUser,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    transaction: {
      create: mocks.create,
      findMany: mocks.findMany,
      count: mocks.count,
      updateMany: mocks.updateMany,
      deleteMany: mocks.deleteMany,
    },
    $transaction: mocks.transaction,
  },
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

import {
  createTransaction,
  deleteTransaction,
  getTransactions,
  updateTransaction,
} from "../../app/actions/transactions";

const validTransaction = {
  title: "Groceries",
  amount: "125.50",
  type: "expense",
  category: "Food",
  description: "Weekly groceries",
  date: "2026-12-02",
};

const storedTransaction = {
  id: "transaction_owner",
  title: "Groceries",
  amount: new Prisma.Decimal("125.50"),
  type: "expense",
  category: "Food",
  description: "Weekly groceries",
  date: new Date("2026-12-02T00:00:00.000Z"),
  createdAt: new Date("2026-12-02T00:00:00.000Z"),
  updatedAt: new Date("2026-12-02T00:00:00.000Z"),
};

describe("transaction Server Action security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getOrCreateUser.mockResolvedValue({ id: "user_owner" });
  });

  it("creates a valid transaction for the authenticated database user", async () => {
    mocks.create.mockResolvedValue(storedTransaction);

    const result = await createTransaction(validTransaction);

    expect(result).toMatchObject({ success: true, data: { id: "transaction_owner" } });
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: "user_owner" }),
      })
    );
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
  });

  it("rejects invalid list filters before querying the database", async () => {
    const result = await getTransactions({ pageSize: 51 });

    expect(result.success).toBe(false);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("scopes list filters and pagination to the authenticated user", async () => {
    mocks.findMany.mockResolvedValue([storedTransaction]);
    mocks.count.mockResolvedValue(1);
    mocks.transaction.mockResolvedValue([[storedTransaction], 1]);

    const result = await getTransactions({
      page: 2,
      pageSize: 10,
      type: "expense",
      category: "Food",
      search: "grocery",
    });

    expect(result).toMatchObject({
      success: true,
      data: { pagination: { page: 2, pageSize: 10, total: 1, totalPages: 1 } },
    });
    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        where: expect.objectContaining({
          userId: "user_owner",
          type: "expense",
          category: "Food",
        }),
      })
    );
  });

  it("rejects an update for a transaction owned by another user", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });

    const result = await updateTransaction({
      id: "transaction_other_user",
      title: "Changed title",
    });

    expect(result).toEqual({
      success: false,
      error: "Transaction not found or access denied.",
    });
    expect(mocks.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "transaction_other_user", userId: "user_owner" },
      })
    );
  });

  it("rejects deletion of a transaction owned by another user", async () => {
    mocks.deleteMany.mockResolvedValue({ count: 0 });

    const result = await deleteTransaction("transaction_other_user");

    expect(result).toEqual({
      success: false,
      error: "Transaction not found or access denied.",
    });
    expect(mocks.deleteMany).toHaveBeenCalledWith({
      where: { id: "transaction_other_user", userId: "user_owner" },
    });
  });

  it("preserves the sign-in redirect for unauthenticated calls", async () => {
    const redirectError = { digest: "NEXT_REDIRECT;replace;/sign-in;307;" };
    mocks.getOrCreateUser.mockRejectedValue(redirectError);

    await expect(createTransaction(validTransaction)).rejects.toBe(redirectError);
  });
});
