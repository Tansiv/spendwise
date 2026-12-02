
"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getOrCreateUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import {
  createTransactionSchema,
  transactionTypeSchema,
} from "@/lib/validations/transaction";

// Standard response returned by every action.
type ActionResult<T> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

// Validate transaction IDs.
const transactionIdSchema = z.object({
  id: z.string().min(1, "Transaction ID is required."),
});

// Validate listing filters and pagination.
const transactionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  type: transactionTypeSchema.optional(),
  category: z.string().trim().max(50).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
}).refine(
  (data) => !data.from || !data.to || data.from <= data.to,
  {
    message: "Start date must not be after end date.",
    path: ["from"],
  }
);

// Convert a date-only value to UTC midnight.
function toUtcDate(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

// Convert Prisma records into serializable objects.
function serializeTransaction(
  transaction: {
    id: string;
    title: string;
    amount: Prisma.Decimal;
    type: string;
    category: string;
    description: string | null;
    date: Date;
    createdAt: Date;
    updatedAt: Date;
  }
) {
  return {
    ...transaction,
    amount: transaction.amount.toString(),
  };
}

// CREATE
export async function createTransaction(
  input: unknown
): Promise<ActionResult<ReturnType<typeof serializeTransaction>>> {
  const user = await getOrCreateUser();

  const parsed = createTransactionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Please correct the transaction details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const data = parsed.data;

    const transaction = await prisma.transaction.create({
      data: {
        userId: user.id,
        title: data.title,
        amount: new Prisma.Decimal(data.amount),
        type: data.type,
        category: data.category,
        description: data.description || null,
        date: toUtcDate(data.date),
      },
    });

    revalidatePath("/dashboard");

    return {
      success: true,
      data: serializeTransaction(transaction),
    };
  } catch (error) {
    console.error("Create transaction failed:", error);

    return {
      success: false,
      error: "Unable to create the transaction. Please try again.",
    };
  }
}

// READ: Retrieve transactions belonging to the signed-in user.
export async function getTransactions(
  input: unknown = {}
): Promise<
  ActionResult<{
    transactions: ReturnType<typeof serializeTransaction>[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  }>
> {
  const user = await getOrCreateUser();

  const parsed = transactionQuerySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid transaction filters.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const { page, pageSize, type, category, from, to } = parsed.data;

    const where: Prisma.TransactionWhereInput = {
      userId: user.id,
      ...(type ? { type } : {}),
      ...(category ? { category } : {}),
      ...(from || to
        ? {
            date: {
              ...(from ? { gte: toUtcDate(from) } : {}),
              ...(to
                ? {
                    lte: new Date(
                      `${to}T23:59:59.999Z`
                    ),
                  }
                : {}),
            },
          }
        : {}),
    };

    const [transactions, total] = await prisma.$transaction([
      prisma.transaction.findMany({
        where,
        orderBy: [
          { date: "desc" },
          { createdAt: "desc" },
        ],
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
    console.error("Get transactions failed:", error);

    return {
      success: false,
      error: "Unable to retrieve transactions.",
    };
  }
}

// UPDATE: Replace all editable transaction fields.
export async function updateTransaction(
  id: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const user = await getOrCreateUser();

  const idResult = transactionIdSchema.safeParse({ id });
  const dataResult = createTransactionSchema.safeParse(input);

  if (!idResult.success || !dataResult.success) {
    return {
      success: false,
      error: "Invalid transaction information.",
      fieldErrors: !dataResult.success
        ? dataResult.error.flatten().fieldErrors
        : undefined,
    };
  }

  try {
    const data = dataResult.data;

    const result = await prisma.transaction.updateMany({
      where: {
        id: idResult.data.id,
        userId: user.id,
      },
      data: {
        title: data.title,
        amount: new Prisma.Decimal(data.amount),
        type: data.type,
        category: data.category,
        description: data.description || null,
        date: toUtcDate(data.date),
      },
    });

    if (result.count === 0) {
      return {
        success: false,
        error: "Transaction not found or access denied.",
      };
    }

    revalidatePath("/dashboard");

    return {
      success: true,
      data: { id: idResult.data.id },
    };
  } catch (error) {
    console.error("Update transaction failed:", error);

    return {
      success: false,
      error: "Unable to update the transaction.",
    };
  }
}

// DELETE
export async function deleteTransaction(
  id: string
): Promise<ActionResult<{ id: string }>> {
  const user = await getOrCreateUser();

  const parsed = transactionIdSchema.safeParse({ id });

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid transaction ID.",
    };
  }

  try {
    const result = await prisma.transaction.deleteMany({
      where: {
        id: parsed.data.id,
        userId: user.id,
      },
    });

    if (result.count === 0) {
      return {
        success: false,
        error: "Transaction not found or access denied.",
      };
    }

    revalidatePath("/dashboard");

    return {
      success: true,
      data: { id: parsed.data.id },
    };
  } catch (error) {
    console.error("Delete transaction failed:", error);

    return {
      success: false,
      error: "Unable to delete the transaction.",
    };
  }
}
