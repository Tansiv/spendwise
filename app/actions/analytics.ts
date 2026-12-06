"use server";

import { Prisma } from "@prisma/client";
import { z } from "zod";

import { getOrCreateUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type {
  AnalyticsRange,
  CategoryBreakdown,
  FinancialSummary,
  MonthlyCashFlow,
  SpendingTrend,
} from "@/types/analytics";

type ActionResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

const analyticsRangeSchema = z
  .object({
    range: z.enum(["30d", "3m", "6m", "12m"]),
  })
  .strict();

function isRedirectError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.startsWith("NEXT_REDIRECT")
  );
}

function getDateRange(range: AnalyticsRange) {
  const now = new Date();
  const endDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );

  let startDate: Date;

  switch (range) {
    case "30d":
      startDate = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29),
      );
      break;
    case "3m":
      startDate = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1),
      );
      break;
    case "6m":
      startDate = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1),
      );
      break;
    case "12m":
      startDate = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1),
      );
      break;
  }

  return { startDate, endDate };
}

async function authenticateUser() {
  let user: Awaited<ReturnType<typeof getOrCreateUser>>;
  try {
    user = await getOrCreateUser();
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Analytics user lookup failed:", error);
    return null;
  }
  return user;
}

export async function getFinancialSummary(
  input: unknown = {}
): Promise<ActionResult<FinancialSummary>> {
  const user = await authenticateUser();
  if (!user) {
    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  const parsed = analyticsRangeSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid date range.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { startDate, endDate } = getDateRange(parsed.data.range);

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { currency: true },
    });

    const [incomeResult, expenseResult] = await Promise.all([
      prisma.transaction.aggregate({
        where: {
          userId: user.id,
          type: "income",
          date: { gte: startDate, lt: endDate },
        },
        _sum: { amount: true },
      }),
      prisma.transaction.aggregate({
        where: {
          userId: user.id,
          type: "expense",
          date: { gte: startDate, lt: endDate },
        },
        _sum: { amount: true },
      }),
    ]);

    const incomeAmount = incomeResult._sum.amount ?? new Prisma.Decimal(0);
    const expenseAmount = expenseResult._sum.amount ?? new Prisma.Decimal(0);
    const netCashFlowDecimal = incomeAmount.minus(expenseAmount);

    const totalIncome = incomeAmount.toFixed(2);
    const totalExpenses = expenseAmount.toFixed(2);
    const netCashFlow = netCashFlowDecimal.toFixed(2);

    const savingsRate = incomeAmount.gt(0)
      ? incomeAmount
          .minus(expenseAmount)
          .div(incomeAmount)
          .mul(100)
          .toNumber()
      : null;

    return {
      success: true,
      data: {
        totalIncome,
        totalExpenses,
        netCashFlow,
        savingsRate,
        currency: dbUser?.currency ?? "USD",
      },
    };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Get financial summary failed:", error);

    return {
      success: false,
      error: "Unable to retrieve financial summary.",
    };
  }
}

export async function getMonthlyCashFlow(
  input: unknown = {}
): Promise<ActionResult<MonthlyCashFlow[]>> {
  const user = await authenticateUser();
  if (!user) {
    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  const parsed = analyticsRangeSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid date range.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { startDate, endDate } = getDateRange(parsed.data.range);

  try {
    const transactions = await prisma.transaction.findMany({
      where: {
        userId: user.id,
        date: { gte: startDate, lt: endDate },
      },
      select: { type: true, amount: true, date: true },
    });

    const monthlyMap = new Map<
      string,
      { income: Prisma.Decimal; expenses: Prisma.Decimal }
    >();

    for (const tx of transactions) {
      const month = tx.date.toISOString().slice(0, 7);
      if (!monthlyMap.has(month)) {
        monthlyMap.set(month, {
          income: new Prisma.Decimal(0),
          expenses: new Prisma.Decimal(0),
        });
      }
      const entry = monthlyMap.get(month)!;
      if (tx.type === "income") {
        entry.income = entry.income.plus(tx.amount);
      } else {
        entry.expenses = entry.expenses.plus(tx.amount);
      }
    }

    const result: MonthlyCashFlow[] = [];
    const current = new Date(startDate);
    while (current < endDate) {
      const month = current.toISOString().slice(0, 7);
      const entry = monthlyMap.get(month) || {
        income: new Prisma.Decimal(0),
        expenses: new Prisma.Decimal(0),
      };
      const net = entry.income.minus(entry.expenses);
      result.push({
        month,
        income: entry.income.toFixed(2),
        expenses: entry.expenses.toFixed(2),
        netCashFlow: net.toFixed(2),
      });
      current.setUTCMonth(current.getUTCMonth() + 1);
      current.setUTCDate(1);
    }

    return { success: true, data: result };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Get monthly cash flow failed:", error);

    return {
      success: false,
      error: "Unable to retrieve monthly cash flow.",
    };
  }
}

export async function getCategoryBreakdown(
  input: unknown = {}
): Promise<ActionResult<CategoryBreakdown[]>> {
  const user = await authenticateUser();
  if (!user) {
    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  const parsed = analyticsRangeSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid date range.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { startDate, endDate } = getDateRange(parsed.data.range);

  try {
    const breakdown = await prisma.transaction.groupBy({
      by: ["category"],
      where: {
        userId: user.id,
        type: "expense",
        date: { gte: startDate, lt: endDate },
      },
      _sum: {
        amount: true,
      },
      orderBy: {
        _sum: {
          amount: "desc",
        },
      },
    });

    let totalExpenses = new Prisma.Decimal(0);
    for (const item of breakdown) {
      if (item._sum.amount) {
        totalExpenses = totalExpenses.plus(item._sum.amount);
      }
    }

    const result: CategoryBreakdown[] = breakdown.map((item) => {
      const totalDec = item._sum.amount ?? new Prisma.Decimal(0);
      const percentage = totalExpenses.gt(0)
        ? totalDec.div(totalExpenses).mul(100).toNumber()
        : 0;
      return {
        category: item.category,
        total: totalDec.toFixed(2),
        percentage,
      };
    });

    return { success: true, data: result };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Get category breakdown failed:", error);

    return {
      success: false,
      error: "Unable to retrieve category breakdown.",
    };
  }
}

export async function getSpendingTrends(
  input: unknown = {}
): Promise<ActionResult<SpendingTrend[]>> {
  const user = await authenticateUser();
  if (!user) {
    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  const parsed = analyticsRangeSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid date range.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { startDate, endDate } = getDateRange(parsed.data.range);
  const isDaily = parsed.data.range === "30d";

  try {
    const transactions = await prisma.transaction.findMany({
      where: {
        userId: user.id,
        type: "expense",
        date: { gte: startDate, lt: endDate },
      },
      select: { amount: true, date: true },
    });

    const trendMap = new Map<string, Prisma.Decimal>();

    for (const tx of transactions) {
      const key = isDaily
        ? tx.date.toISOString().slice(0, 10)
        : tx.date.toISOString().slice(0, 7);
      const current = trendMap.get(key) ?? new Prisma.Decimal(0);
      trendMap.set(key, current.plus(tx.amount));
    }

    const result: SpendingTrend[] = [];
    const current = new Date(startDate);
    while (current < endDate) {
      const key = isDaily
        ? current.toISOString().slice(0, 10)
        : current.toISOString().slice(0, 7);
      const amountDec = trendMap.get(key) ?? new Prisma.Decimal(0);
      result.push({
        date: key,
        expenses: amountDec.toFixed(2),
      });
      if (isDaily) {
        current.setUTCDate(current.getUTCDate() + 1);
      } else {
        current.setUTCMonth(current.getUTCMonth() + 1);
        current.setUTCDate(1);
      }
    }

    return { success: true, data: result };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Get spending trends failed:", error);

    return {
      success: false,
      error: "Unable to retrieve spending trends.",
    };
  }
}
