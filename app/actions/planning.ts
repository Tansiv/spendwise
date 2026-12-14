"use server";

import { getOrCreateUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { forecastQuerySchema } from "@/lib/validations/planning";
import {
  computeFinancialForecast,
  ForecastScheduleInput,
} from "@/lib/forecasting/forecasting-engine";
import { formatDateOnly, parseDateOnly } from "@/lib/recurrence/recurrence-engine";
import type { FinancialPlanningData, ForecastOccurrenceInput } from "@/types/planning";

type ActionResult<T> =
  | { success: true; data: T }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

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

function effectiveScheduleStart(startDate: Date, nextRunAt: Date): Date {
  const anchor = parseDateOnly(startDate);
  const pointer = parseDateOnly(nextRunAt);
  return pointer > anchor ? pointer : anchor;
}

/**
 * Server action to retrieve deterministic financial forecast (30, 60, or 90 days).
 * Strictly read-only: does not modify or create transaction records or schedules.
 *
 * Data flow:
 * 1. Authenticate the user.
 * 2. Fetch the user's recurring schedules.
 * 3. Query the occurrence ledger (bounded to relevant schedules and dates) to determine
 *    which occurrences are already represented by actual transactions.
 * 4. Pass schedule data + nextRunAt + occurrence-ledger state to the pure forecasting engine.
 */
export async function getFinancialForecast(
  input: unknown
): Promise<ActionResult<FinancialPlanningData>> {
  let user: Awaited<ReturnType<typeof getOrCreateUser>>;

  try {
    user = await getOrCreateUser();
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Get financial forecast user lookup failed:", error);
    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  if (!user || !user.id) {
    return {
      success: false,
      error: "Unable to connect your account. Please refresh and try again.",
    };
  }

  const parsed = forecastQuerySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid forecast range.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { range } = parsed.data;

  const MAX_FORECAST_SCHEDULES = 50;
  const MAX_FORECAST_OCCURRENCES = 1000;
  const referenceDateStr = formatDateOnly(new Date());
  const refDate = parseDateOnly(referenceDateStr);
  const rangeEnd = new Date(refDate.getTime());
  rangeEnd.setUTCDate(rangeEnd.getUTCDate() + range - 1);

  try {
    const snapshot = await prisma.$transaction(async (tx) => {
      const schedules = await tx.recurringTransaction.findMany({
        where: { userId: user.id, status: "ACTIVE" },
        select: {
          id: true,
          title: true,
          amount: true,
          type: true,
          category: true,
          frequency: true,
          interval: true,
          startDate: true,
          nextRunAt: true,
          endDate: true,
          status: true,
        },
        take: MAX_FORECAST_SCHEDULES + 1,
        orderBy: [{ nextRunAt: "asc" }, { id: "asc" }],
      });

      if (schedules.length > MAX_FORECAST_SCHEDULES) {
        return { schedules: [], occurrences: [], error: "schedules" as const };
      }

      if (schedules.length === 0) {
        return { schedules, occurrences: [], error: null };
      }

      const occurrences = await tx.recurringTransactionOccurrence.findMany({
        where: {
          OR: schedules.map((schedule) => ({
            recurringTransactionId: schedule.id,
            occurrenceDate: {
              gte: effectiveScheduleStart(schedule.startDate, schedule.nextRunAt),
              lte: rangeEnd,
            },
          })),
        },
        select: {
          recurringTransactionId: true,
          occurrenceDate: true,
          status: true,
          transaction: { select: { id: true } },
        },
        orderBy: [{ occurrenceDate: "asc" }, { recurringTransactionId: "asc" }],
        take: MAX_FORECAST_OCCURRENCES + 1,
      });

      if (occurrences.length > MAX_FORECAST_OCCURRENCES) {
        return { schedules, occurrences: [], error: "occurrences" as const };
      }

      return { schedules, occurrences, error: null };
    }, { isolationLevel: "RepeatableRead" });

    if (snapshot.error === "schedules") {
      return {
        success: false,
        error: "Too many active recurring schedules to compute a complete forecast.",
      };
    }
    if (snapshot.error === "occurrences") {
      return {
        success: false,
        error: "Too many occurrence records to compute a complete forecast.",
      };
    }

    const schedules = snapshot.schedules;

    const occurrencesBySchedule = new Map<string, ForecastOccurrenceInput[]>();
    for (const occ of snapshot.occurrences) {
      const dateStr = formatDateOnly(occ.occurrenceDate);
      const entry: ForecastOccurrenceInput = {
        recurringTransactionId: occ.recurringTransactionId,
        occurrenceDate: dateStr,
        status: occ.status as ForecastOccurrenceInput["status"],
        hasTransaction: !!occ.transaction,
      };
      const arr = occurrencesBySchedule.get(occ.recurringTransactionId);
      if (arr) {
        arr.push(entry);
      } else {
        occurrencesBySchedule.set(occ.recurringTransactionId, [entry]);
      }
    }

    const forecastInputs: ForecastScheduleInput[] = schedules.map((s) => ({
      id: s.id,
      title: s.title,
      amount: s.amount,
      type: s.type,
      category: s.category,
      frequency: s.frequency,
      interval: s.interval,
      startDate: s.startDate,
      nextRunAt: s.nextRunAt,
      endDate: s.endDate,
      status: s.status,
      occurrences: occurrencesBySchedule.get(s.id) ?? [],
    }));

    const forecast = computeFinancialForecast(range, forecastInputs, referenceDateStr);

    return {
      success: true,
      data: forecast,
    };
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Get financial forecast failed:", error);
    return {
      success: false,
      error: "Unable to retrieve financial forecast.",
    };
  }
}
