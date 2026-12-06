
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

    expect(result).toMatchObject({
      success: true,
      data: { id: "transaction_owner" },
    });

    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: "user_owner" }),
      })
    );

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
  });

  it("returns a structured error when the database write fails", async () => {
    mocks.create.mockRejectedValue(new Error("database unavailable"));

    const result = await createTransaction(validTransaction);

    expect(result).toEqual({
      success: false,
      error:
        "Unable to save the transaction. Please check your connection and try again.",
    });
  });

  it("preserves authentication redirects during transaction creation", async () => {
    const redirectError = {
      digest: "NEXT_REDIRECT;replace;/sign-in;307;",
    };

    mocks.getOrCreateUser.mockRejectedValue(redirectError);

    await expect(createTransaction(validTransaction)).rejects.toBe(
      redirectError
    );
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
      data: {
        pagination: {
          page: 2,
          pageSize: 10,
          total: 1,
          totalPages: 1,
        },
      },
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
        where: {
          id: "transaction_other_user",
          userId: "user_owner",
        },
      })
    );
  });

  it("successfully updates a transaction owned by the authenticated user", async () => {
    mocks.updateMany.mockResolvedValue({ count: 1 });

    const result = await updateTransaction({
      id: "transaction_owner",
      title: "Updated groceries",
    });

    expect(result).toEqual({
      success: true,
      data: { id: "transaction_owner" },
    });

    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: {
        id: "transaction_owner",
        userId: "user_owner",
      },
      data: {
        title: "Updated groceries",
      },
    });

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
  });

  it("rejects deletion of a transaction owned by another user", async () => {
    mocks.deleteMany.mockResolvedValue({ count: 0 });

    const result = await deleteTransaction("transaction_other_user");

    expect(result).toEqual({
      success: false,
      error: "Transaction not found or access denied.",
    });

    expect(mocks.deleteMany).toHaveBeenCalledWith({
      where: {
        id: "transaction_other_user",
        userId: "user_owner",
      },
    });
  });

  it("successfully deletes a transaction owned by the authenticated user", async () => {
    mocks.deleteMany.mockResolvedValue({ count: 1 });

    const result = await deleteTransaction("transaction_owner");

    expect(result).toEqual({
      success: true,
      data: { id: "transaction_owner" },
    });

    expect(mocks.deleteMany).toHaveBeenCalledWith({
      where: {
        id: "transaction_owner",
        userId: "user_owner",
      },
    });

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
  });

  it("preserves the sign-in redirect for unauthenticated calls", async () => {
    const redirectError = {
      digest: "NEXT_REDIRECT;replace;/sign-in;307;",
    };

    mocks.getOrCreateUser.mockRejectedValue(redirectError);

    await expect(createTransaction(validTransaction)).rejects.toBe(
      redirectError
    );
  });

  it("returns a structured error when update database write fails", async () => {
    mocks.getOrCreateUser.mockResolvedValue({ id: "user_owner" });
    mocks.updateMany.mockRejectedValue(new Error("database unavailable"));

    const result = await updateTransaction({
      id: "transaction_owner",
      title: "Updated groceries",
    });

    expect(result).toEqual({
      success: false,
      error: "Unable to update the transaction.",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("returns a structured error when delete database write fails", async () => {
    mocks.getOrCreateUser.mockResolvedValue({ id: "user_owner" });
    mocks.deleteMany.mockRejectedValue(new Error("database unavailable"));

    const result = await deleteTransaction("transaction_owner");

    expect(result).toEqual({
      success: false,
      error: "Unable to delete the transaction.",
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("preserves sign-in redirect for unauthenticated update", async () => {
    const redirectError = {
      digest: "NEXT_REDIRECT;replace;/sign-in;307;",
    };

    mocks.getOrCreateUser.mockRejectedValue(redirectError);

    await expect(
      updateTransaction({ id: "transaction_owner", title: "Updated" })
    ).rejects.toBe(redirectError);
  });

  it("preserves sign-in redirect for unauthenticated delete", async () => {
    const redirectError = {
      digest: "NEXT_REDIRECT;replace;/sign-in;307;",
    };

    mocks.getOrCreateUser.mockRejectedValue(redirectError);

    await expect(deleteTransaction("transaction_owner")).rejects.toBe(
      redirectError
    );
  });

  it("reports success when revalidation fails after successful create", async () => {
    mocks.create.mockResolvedValue(storedTransaction);
    mocks.revalidatePath.mockImplementation(() => {
      throw new Error("revalidation failed");
    });

    const result = await createTransaction(validTransaction);

    expect(result).toMatchObject({
      success: true,
      data: { id: "transaction_owner" },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
  });

  it("reports success when revalidation fails after successful update", async () => {
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.revalidatePath.mockImplementation(() => {
      throw new Error("revalidation failed");
    });

    const result = await updateTransaction({
      id: "transaction_owner",
      title: "Updated groceries",
    });

    expect(result).toMatchObject({
      success: true,
      data: { id: "transaction_owner" },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
  });

  it("reports success when revalidation fails after successful delete", async () => {
    mocks.deleteMany.mockResolvedValue({ count: 1 });
    mocks.revalidatePath.mockImplementation(() => {
      throw new Error("revalidation failed");
    });

    const result = await deleteTransaction("transaction_owner");

    expect(result).toMatchObject({
      success: true,
      data: { id: "transaction_owner" },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
  });

  it("returns empty transaction list when no records exist", async () => {
    mocks.findMany.mockResolvedValue([]);
    mocks.count.mockResolvedValue(0);
    mocks.transaction.mockResolvedValue([[], 0]);

    const result = await getTransactions({});

    expect(result).toMatchObject({
      success: true,
      data: {
        transactions: [],
        pagination: {
          page: 1,
          pageSize: 10,
          total: 0,
          totalPages: 1,
        },
      },
    });
  });
});
