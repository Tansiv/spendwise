"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getOrCreateUser } from "@/lib/auth";
import { budgetInputSchema, type BudgetInput } from "@/lib/validations/budget";
import type { Budget, BudgetWithSpending, BudgetActionResult } from "@/types/budget";

function isRedirectError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest: unknown }).digest === "string" &&
    ((error as { digest: string }).digest.startsWith("NEXT_REDIRECT") ||
      (error as { digest: string }).digest.includes("NEXT_REDIRECT"))
  );
}

async function authenticateUser() {
  try {
    const user = await getOrCreateUser();
    return user;
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Budget user authentication failed:", error);
    return null;
  }
}

export async function getBudgets(input: { month?: number; year?: number } = {}): Promise<BudgetActionResult<BudgetWithSpending[]>> {
  const user = await authenticateUser();
  if (!user) {
    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  const targetYear = input.year ?? new Date().getUTCFullYear();
  const targetMonth = input.month !== undefined ? input.month : new Date().getUTCMonth() + 1;

  try {
    const budgets = await prisma.budget.findMany({
      where: {
        userId: user.id,
        year: targetYear,
        OR: [
          { month: targetMonth },
          { month: 0 },
        ],
      },
      orderBy: [{ year: "desc" }, { month: "desc" }, { category: "asc" }],
    });

    let startDate: Date;
    let endDate: Date;

    if (targetMonth === 0) {
      startDate = new Date(Date.UTC(targetYear, 0, 1, 0, 0, 0, 0));
      endDate = new Date(Date.UTC(targetYear + 1, 0, 1, 0, 0, 0, 0));
    } else {
      startDate = new Date(Date.UTC(targetYear, targetMonth - 1, 1, 0, 0, 0, 0));
      endDate = new Date(Date.UTC(targetMonth === 12 ? targetYear + 1 : targetYear, targetMonth === 12 ? 0 : targetMonth, 1, 0, 0, 0, 0));
    }

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: user.id,
        type: "expense",
        date: { gte: startDate, lt: endDate },
      },
      select: { category: true, amount: true },
    });

    const spendingMap = new Map<string, Prisma.Decimal>();
    for (const tx of transactions) {
      const cat = tx.category;
      const current = spendingMap.get(cat) ?? new Prisma.Decimal(0);
      spendingMap.set(cat, current.plus(tx.amount));
    }

    const result: BudgetWithSpending[] = budgets.map((b) => {
      const budgetAmount = new Prisma.Decimal(b.amount);
      const spentAmount = spendingMap.get(b.category) ?? new Prisma.Decimal(0);
      const remainingDecimal = budgetAmount.minus(spentAmount);
      const percentage = budgetAmount.gt(0)
        ? spentAmount.div(budgetAmount).mul(100).toNumber()
        : 0;

      let status: "normal" | "warning" | "exceeded" = "normal";
      if (percentage >= 100) {
        status = "exceeded";
      } else if (percentage >= 80) {
        status = "warning";
      }

      return {
        id: b.id,
        category: b.category,
        amount: budgetAmount.toFixed(2),
        month: b.month,
        year: b.year,
        createdAt: b.createdAt.toISOString(),
        updatedAt: b.updatedAt.toISOString(),
        spent: spentAmount.toFixed(2),
        remaining: remainingDecimal.toFixed(2),
        percentage,
        status,
      };
    });

    return { success: true, data: result };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Get budgets failed:", error);
    return {
      success: false,
      error: "Unable to retrieve budgets.",
    };
  }
}

export async function createBudget(input: BudgetInput): Promise<BudgetActionResult<Budget>> {
  const user = await authenticateUser();
  if (!user) {
    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  const parsed = budgetInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid budget details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { category, amount, month, year } = parsed.data;

  try {
    const existing = await prisma.budget.findFirst({
      where: {
        userId: user.id,
        category,
        month,
        year,
      },
    });

    if (existing) {
      return {
        success: false,
        error: "A budget for this category and period already exists.",
      };
    }

    const budget = await prisma.budget.create({
      data: {
        userId: user.id,
        category,
        amount: new Prisma.Decimal(amount),
        month,
        year,
      },
    });

    try {
      revalidatePath("/dashboard");
    } catch {
      // revalidatePath may fail outside Next.js request context (e.g., in tests)
    }

    return {
      success: true,
      data: {
        id: budget.id,
        category: budget.category,
        amount: budget.amount.toFixed(2),
        month: budget.month,
        year: budget.year,
        createdAt: budget.createdAt.toISOString(),
        updatedAt: budget.updatedAt.toISOString(),
      },
    };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        success: false,
        error: "A budget for this category and period already exists.",
      };
    }
    console.error("Create budget failed:", error);
    return {
      success: false,
      error: "Unable to create budget.",
    };
  }
}

export async function updateBudget(
  id: string,
  input: BudgetInput
): Promise<BudgetActionResult<Budget>> {
  const user = await authenticateUser();
  if (!user) {
    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  const parsed = budgetInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid budget details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { category, amount, month, year } = parsed.data;

  try {
    const budgetRecord = await prisma.budget.findUnique({
      where: { id },
    });

    if (!budgetRecord || budgetRecord.userId !== user.id) {
      return {
        success: false,
        error: "Budget not found.",
      };
    }

    const duplicate = await prisma.budget.findFirst({
      where: {
        userId: user.id,
        category,
        month,
        year,
        NOT: { id },
      },
    });

    if (duplicate) {
      return {
        success: false,
        error: "Another budget for this category and period already exists.",
      };
    }

    const updated = await prisma.budget.update({
      where: { id },
      data: {
        category,
        amount: new Prisma.Decimal(amount),
        month,
        year,
      },
    });

    try {
      revalidatePath("/dashboard");
    } catch {
      // revalidatePath may fail outside Next.js request context (e.g., in tests)
    }

    return {
      success: true,
      data: {
        id: updated.id,
        category: updated.category,
        amount: updated.amount.toFixed(2),
        month: updated.month,
        year: updated.year,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        success: false,
        error: "Another budget for this category and period already exists.",
      };
    }
    console.error("Update budget failed:", error);
    return {
      success: false,
      error: "Unable to update budget.",
    };
  }
}

export async function deleteBudget(id: string): Promise<BudgetActionResult<{ id: string }>> {
  const user = await authenticateUser();
  if (!user) {
    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  try {
    const budgetRecord = await prisma.budget.findUnique({
      where: { id },
    });

    if (!budgetRecord || budgetRecord.userId !== user.id) {
      return {
        success: false,
        error: "Budget not found.",
      };
    }

    await prisma.budget.delete({
      where: { id },
    });

    try {
      revalidatePath("/dashboard");
    } catch {
      // revalidatePath may fail outside Next.js request context (e.g., in tests)
    }

    return {
      success: true,
      data: { id },
    };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Delete budget failed:", error);
    return {
      success: false,
      error: "Unable to delete budget.",
    };
  }
}