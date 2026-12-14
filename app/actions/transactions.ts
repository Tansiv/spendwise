
"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getOrCreateUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type {
  SerializedTransaction,
  TransactionType,
} from "@/types/transaction";
import {
  createTransactionSchema,
  transactionTypeSchema,
  updateTransactionSchema,
} from "@/lib/validations/transaction";

type ActionResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

const transactionIdSchema = z.string().min(1, "Transaction ID is required.");
const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid calendar date.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Use a valid calendar date.");

// IMPORTANT: Keep this schema private.
// Files with "use server" may only export async functions.
const transactionQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(10),
    type: transactionTypeSchema.optional(),
    category: z.string().trim().min(1).max(50).optional(),
    search: z.string().trim().min(1).max(100).optional(),
    startDate: dateOnlySchema.optional(),
    endDate: dateOnlySchema.optional(),
  })
  .strict()
  .refine((filters) => !filters.startDate || !filters.endDate || filters.startDate <= filters.endDate, {
    message: "Start date must be on or before end date.",
    path: ["endDate"],
  });

function toUtcDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

function serializeTransaction(transaction: {
  id: string;
  title: string;
  amount: Prisma.Decimal;
  type: string;
  category: string;
  description: string | null;
  date: Date;
  createdAt: Date;
  updatedAt: Date;
}): SerializedTransaction {
  return {
    id: transaction.id,
    title: transaction.title,
    amount: transaction.amount.toString(),
    type: transaction.type as TransactionType,
    category: transaction.category,
    description: transaction.description,
    date: transaction.date.toISOString(),
    createdAt: transaction.createdAt.toISOString(),
    updatedAt: transaction.updatedAt.toISOString(),
  };
}

function isRedirectError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.startsWith("NEXT_REDIRECT")
  );
}

export async function createTransaction(
  input: unknown
): Promise<ActionResult<SerializedTransaction>> {
  let user: Awaited<ReturnType<typeof getOrCreateUser>>;

  try {
    user = await getOrCreateUser();
  } catch (error) {
    if (isRedirectError(error)) throw error;

    console.error("Create transaction user lookup failed:", error);

    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  const parsed = createTransactionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Please correct the transaction details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  let transaction: Awaited<ReturnType<typeof prisma.transaction.create>>;

  try {
    transaction = await prisma.transaction.create({
      data: {
        userId: user.id,
        title: parsed.data.title,
        amount: new Prisma.Decimal(parsed.data.amount),
        type: parsed.data.type,
        category: parsed.data.category,
        description: parsed.data.description || null,
        date: toUtcDate(parsed.data.date),
      },
    });
  } catch (error) {
    console.error("Create transaction database write failed:", error);

    return {
      success: false,
      error:
        "Unable to save the transaction. Please check your connection and try again.",
    };
  }

  try {
    revalidatePath("/dashboard");
  } catch (error) {
    console.error(
      "Transaction saved, but dashboard revalidation failed:",
      error
    );
  }

  return {
    success: true,
    data: serializeTransaction(transaction),
  };
}

export async function getTransactions(
  input: unknown = {}
): Promise<
  ActionResult<{
    transactions: SerializedTransaction[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  }>
> {
  try {
    const user = await getOrCreateUser();
    const parsed = transactionQuerySchema.safeParse(input);

    if (!parsed.success) {
      return {
        success: false,
        error: "Invalid transaction filters.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { page, pageSize, type, category, search, startDate, endDate } = parsed.data;

    const dateFilter: Prisma.DateTimeFilter = {};
    if (startDate) dateFilter.gte = toUtcDate(startDate);
    if (endDate) {
      const endExclusive = toUtcDate(endDate);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
      dateFilter.lt = endExclusive;
    }

    const where: Prisma.TransactionWhereInput = {
      userId: user.id,
      ...(type ? { type } : {}),
      ...(category ? { category } : {}),
      ...(startDate || endDate ? { date: dateFilter } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [transactions, total] = await prisma.$transaction([
      prisma.transaction.findMany({
        where,
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.transaction.count({ where }),
    ]);

    return {
      success: true,
      data: {
        transactions: transactions.map(serializeTransaction),
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      },
    };
  } catch (error) {
    if (isRedirectError(error)) throw error;

    console.error("Get transactions failed:", error);

    return {
      success: false,
      error: "Unable to retrieve transactions.",
    };
  }
}

export async function updateTransaction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  let user: Awaited<ReturnType<typeof getOrCreateUser>>;

  try {
    user = await getOrCreateUser();
  } catch (error) {
    if (isRedirectError(error)) throw error;

    console.error("Update transaction user lookup failed:", error);

    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  const parsed = updateTransactionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Please correct the transaction details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { id, ...fields } = parsed.data;

  const data = {
    ...(fields.title !== undefined ? { title: fields.title } : {}),
    ...(fields.amount !== undefined
      ? { amount: new Prisma.Decimal(fields.amount) }
      : {}),
    ...(fields.type !== undefined ? { type: fields.type } : {}),
    ...(fields.category !== undefined ? { category: fields.category } : {}),
    ...(fields.description !== undefined
      ? { description: fields.description || null }
      : {}),
    ...(fields.date !== undefined ? { date: toUtcDate(fields.date) } : {}),
  };

  let result: Prisma.BatchPayload;

  try {
    result = await prisma.transaction.updateMany({
      where: { id, userId: user.id },
      data,
    });
  } catch (error) {
    console.error("Update transaction database write failed:", error);

    return {
      success: false,
      error: "Unable to update the transaction.",
    };
  }

  if (result.count === 0) {
    return {
      success: false,
      error: "Transaction not found or access denied.",
    };
  }

  try {
    revalidatePath("/dashboard");
  } catch (error) {
    console.error(
      "Transaction updated, but dashboard revalidation failed:",
      error
    );
  }

  return {
    success: true,
    data: { id },
  };
}

export async function deleteTransaction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  let user: Awaited<ReturnType<typeof getOrCreateUser>>;

  try {
    user = await getOrCreateUser();
  } catch (error) {
    if (isRedirectError(error)) throw error;

    console.error("Delete transaction user lookup failed:", error);

    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  const parsed = transactionIdSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid transaction ID.",
    };
  }

  let result: Prisma.BatchPayload;

  try {
    result = await prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.findFirst({
        where: { id: parsed.data, userId: user.id },
        select: { occurrenceId: true },
      });

      if (!transaction) return { count: 0 };

      const deleted = await tx.transaction.deleteMany({
        where: { id: parsed.data, userId: user.id },
      });

      if (deleted.count > 0 && transaction.occurrenceId) {
        await tx.recurringTransactionOccurrence.updateMany({
          where: {
            id: transaction.occurrenceId,
            status: "PROCESSED",
            recurringTransaction: { userId: user.id },
          },
          data: { status: "DELETED" },
        });
      }

      return deleted;
    });
  } catch (error) {
    console.error("Delete transaction database operation failed:", error);

    return {
      success: false,
      error: "Unable to delete the transaction.",
    };
  }

  if (result.count === 0) {
    return {
      success: false,
      error: "Transaction not found or access denied.",
    };
  }

  try {
    revalidatePath("/dashboard");
  } catch (error) {
    console.error(
      "Transaction deleted, but dashboard revalidation failed:",
      error
    );
  }

  return {
    success: true,
    data: { id: parsed.data },
  };
}
