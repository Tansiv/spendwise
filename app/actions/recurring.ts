"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { getOrCreateUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type {
  SerializedRecurringSchedule,
  RecurringActionResult,
  RecurringFrequency,
  RecurringStatus,
  RecurringType,
  GenerationResult,
  UpcomingRecurringPayment,
} from "@/types/recurring";
import {
  createRecurringScheduleSchema,
  updateRecurringScheduleSchema,
  updateRecurringStatusSchema,
  recurringQuerySchema,
  generateOccurrencesSchema,
} from "@/lib/validations/recurring";
import {
  calculateNextRunAt,
  parseDateOnly,
  generateOccurrencesInRange,
} from "@/lib/recurrence/recurrence-engine";
import type { ScheduleRule } from "@/lib/recurrence/recurrence-engine";
import { generateDueRecurringTransactionsForUser } from "@/lib/recurrence/generation-service";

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

function serializeRecurringSchedule(schedule: {
  id: string;
  userId: string;
  title: string;
  amount: Prisma.Decimal;
  type: string;
  category: string;
  frequency: string;
  interval: number;
  startDate: Date;
  nextRunAt: Date;
  endDate: Date | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}): SerializedRecurringSchedule {
  return {
    id: schedule.id,
    title: schedule.title,
    amount: schedule.amount.toString(),
    type: schedule.type as RecurringType,
    category: schedule.category,
    frequency: schedule.frequency as RecurringFrequency,
    interval: schedule.interval,
    startDate: schedule.startDate.toISOString().split("T")[0],
    nextRunAt: schedule.nextRunAt.toISOString().split("T")[0],
    endDate: schedule.endDate ? schedule.endDate.toISOString().split("T")[0] : null,
    status: schedule.status as RecurringStatus,
    createdAt: schedule.createdAt.toISOString(),
    updatedAt: schedule.updatedAt.toISOString(),
  };
}

function toUtcDate(value: string): Date {
  return parseDateOnly(value);
}

export async function createRecurringSchedule(
  input: unknown
): Promise<RecurringActionResult<SerializedRecurringSchedule>> {
  let user: Awaited<ReturnType<typeof getOrCreateUser>>;

  try {
    user = await getOrCreateUser();
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Create recurring schedule user lookup failed:", error);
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

  const parsed = createRecurringScheduleSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Please correct the recurring schedule details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;
  const startDate = toUtcDate(data.startDate);
  const endDate = data.endDate ? toUtcDate(data.endDate) : null;

  const nextRunAtStr = calculateNextRunAt(
    {
      startDate,
      frequency: data.frequency,
      interval: data.interval,
      endDate,
      status: "ACTIVE",
    },
    new Date()
  );

  if (!nextRunAtStr) {
    return {
      success: false,
      error:
        "No eligible occurrence exists for this schedule within the specified date range.",
    };
  }
  const nextRunAt = toUtcDate(nextRunAtStr);

  try {
    const schedule = await prisma.recurringTransaction.create({
      data: {
        userId: user.id,
        title: data.title,
        amount: new Prisma.Decimal(data.amount),
        type: data.type,
        category: data.category,
        frequency: data.frequency,
        interval: data.interval,
        startDate,
        nextRunAt,
        endDate,
        status: "ACTIVE",
      },
    });

    try {
      revalidatePath("/dashboard");
    } catch (err) {
      console.error("Dashboard revalidation failed:", err);
    }

    return {
      success: true,
      data: serializeRecurringSchedule(schedule),
    };
  } catch (error) {
    console.error("Create recurring schedule database write failed:", error);
    return {
      success: false,
      error: "Unable to save the recurring schedule. Please try again.",
    };
  }
}

export async function getRecurringSchedules(
  input: unknown = {}
): Promise<
  RecurringActionResult<{
    schedules: SerializedRecurringSchedule[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  }>
> {
  let user: Awaited<ReturnType<typeof getOrCreateUser>>;

  try {
    user = await getOrCreateUser();
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Get recurring schedules user lookup failed:", error);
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

  const parsed = recurringQuerySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid recurring schedule filters.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { page, pageSize, status, frequency } = parsed.data;

  const where: Prisma.RecurringTransactionWhereInput = {
    userId: user.id,
    ...(status ? { status } : {}),
    ...(frequency ? { frequency } : {}),
  };

  try {
    const [schedules, total] = await prisma.$transaction([
      prisma.recurringTransaction.findMany({
        where,
        orderBy: [{ nextRunAt: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.recurringTransaction.count({ where }),
    ]);

    return {
      success: true,
      data: {
        schedules: schedules.map(serializeRecurringSchedule),
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      },
    };
  } catch (error) {
    console.error("Get recurring schedules failed:", error);
    return {
      success: false,
      error: "Unable to retrieve recurring schedules.",
    };
  }
}

export async function updateRecurringSchedule(
  input: unknown
): Promise<RecurringActionResult<{ id: string }>> {
  let user: Awaited<ReturnType<typeof getOrCreateUser>>;

  try {
    user = await getOrCreateUser();
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Update recurring schedule user lookup failed:", error);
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

  const parsed = updateRecurringScheduleSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Please correct the recurring schedule details.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { id, ...fields } = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw`SELECT id FROM "RecurringTransaction" WHERE id = ${id} AND "userId" = ${user.id} FOR UPDATE`;
      const lockedRows = Array.isArray(locked) ? locked : [];
      if (lockedRows.length === 0) {
        return { success: false as const, error: "Recurring schedule not found or access denied." };
      }

      const schedule = await tx.recurringTransaction.findUnique({
        where: { id },
      });

      if (!schedule || schedule.userId !== user.id) {
        return { success: false as const, error: "Recurring schedule not found or access denied." };
      }

      if (schedule.status === "CANCELLED") {
        return { success: false as const, error: "Cannot update a cancelled schedule." };
      }

      const updateData: Prisma.RecurringTransactionUpdateInput = {};

      if (fields.title !== undefined) {
        updateData.title = fields.title;
      }
      if (fields.amount !== undefined) {
        updateData.amount = new Prisma.Decimal(fields.amount);
      }
      if (fields.category !== undefined) {
        updateData.category = fields.category;
      }

      if (fields.endDate !== undefined) {
        const newEndDate = fields.endDate ? toUtcDate(fields.endDate) : null;
        updateData.endDate = newEndDate;

        const referenceDate = parseDateOnly(new Date());
        const existingNextRunAt = parseDateOnly(schedule.nextRunAt);
        const oldEndDate = schedule.endDate ? parseDateOnly(schedule.endDate) : null;

        if (newEndDate) {
          const newEndDateOnly = parseDateOnly(newEndDate);

          await tx.recurringTransactionOccurrence.deleteMany({
            where: {
              recurringTransactionId: id,
              status: "PENDING",
              occurrenceDate: { gt: newEndDate },
              transaction: null,
            },
          });

          const endDateChanged = oldEndDate === null || newEndDateOnly.getTime() !== oldEndDate.getTime();

          if (existingNextRunAt <= referenceDate) {
            if (endDateChanged && existingNextRunAt > newEndDateOnly) {
              return { success: false as const, error: "Cannot set end date before the next due occurrence. The schedule has overdue occurrences that would be invalidated." };
            }
          } else {
            const anchor = parseDateOnly(schedule.startDate);
            const nextRunStr = calculateNextRunAt(
              {
                startDate: anchor,
                frequency: schedule.frequency as RecurringFrequency,
                interval: schedule.interval,
                endDate: newEndDate,
                status: schedule.status as RecurringStatus,
              },
              referenceDate
            );

            if (nextRunStr) {
              updateData.nextRunAt = toUtcDate(nextRunStr);
            } else if (endDateChanged) {
              return { success: false as const, error: "The new end date leaves no valid future occurrences for this schedule." };
            }
          }
        }
      }

      await tx.recurringTransaction.update({
        where: { id },
        data: updateData,
      });

      return { success: true as const, id };
    });

    if (!result.success) {
      return {
        success: false,
        error: result.error,
      };
    }

    try {
      revalidatePath("/dashboard");
    } catch (err) {
      console.error("Dashboard revalidation failed:", err);
    }

    return {
      success: true,
      data: { id },
    };
  } catch (error) {
    console.error("Update recurring schedule database write failed:", error);
    return {
      success: false,
      error: "Unable to update the recurring schedule. Please try again.",
    };
  }
}

type RecurringLifecycleAction = "pause" | "resume" | "cancel";

function statusTransitionTarget(
  current: RecurringStatus,
  action: RecurringLifecycleAction
): RecurringStatus | null {
  if (current === "CANCELLED") return null;

  if (action === "pause") {
    return current === "ACTIVE" ? "PAUSED" : null;
  }

  if (action === "resume") {
    return current === "PAUSED" ? "ACTIVE" : null;
  }

  return current === "ACTIVE" || current === "PAUSED" ? "CANCELLED" : null;
}

function transitionRejectionMessage(
  current: RecurringStatus,
  action: RecurringLifecycleAction
): string {
  if (current === "CANCELLED") {
    return `This schedule is cancelled and cannot be ${action}d.`;
  }

  if (action === "pause") {
    return "Only active schedules can be paused.";
  }

  if (action === "resume") {
    return "Only paused schedules can be resumed.";
  }

  return "This schedule cannot be cancelled in its current state.";
}

async function transitionRecurringSchedule(
  input: unknown,
  action: RecurringLifecycleAction
): Promise<RecurringActionResult<{ id: string; status: RecurringStatus }>> {
  let user: Awaited<ReturnType<typeof getOrCreateUser>>;

  try {
    user = await getOrCreateUser();
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error(`Recurring schedule ${action} user lookup failed:`, error);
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

  const parsed = updateRecurringStatusSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid schedule action.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { id } = parsed.data;
  const actionVerb = action === "cancel" ? "cancel" : action;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw`SELECT id FROM "RecurringTransaction" WHERE id = ${id} AND "userId" = ${user.id} FOR UPDATE`;
      const lockedRows = Array.isArray(locked) ? locked : [];
      if (lockedRows.length === 0) {
        return { success: false as const, error: "Recurring schedule not found or access denied." };
      }

      const schedule = await tx.recurringTransaction.findUnique({
        where: { id },
      });

      if (!schedule || schedule.userId !== user.id) {
        return { success: false as const, error: "Recurring schedule not found or access denied." };
      }

      const targetStatus = statusTransitionTarget(schedule.status as RecurringStatus, action);

      if (!targetStatus) {
        return {
          success: false as const,
          error: transitionRejectionMessage(schedule.status as RecurringStatus, action),
        };
      }

      await tx.recurringTransaction.update({
        where: { id },
        data: { status: targetStatus },
      });

      return { success: true as const, id, status: targetStatus };
    });

    if (!result.success) {
      return { success: false, error: result.error };
    }

    try {
      revalidatePath("/dashboard");
    } catch (err) {
      console.error("Dashboard revalidation failed:", err);
    }

    return {
      success: true,
      data: { id: result.id, status: result.status },
    };
  } catch (error) {
    console.error(`Recurring schedule ${actionVerb} failed:`, error);
    return {
      success: false,
      error: `Unable to ${actionVerb} the recurring schedule. Please try again.`,
    };
  }
}

export async function pauseRecurringSchedule(
  input: unknown
): Promise<RecurringActionResult<{ id: string; status: RecurringStatus }>> {
  return transitionRecurringSchedule(input, "pause");
}

export async function resumeRecurringSchedule(
  input: unknown
): Promise<RecurringActionResult<{ id: string; status: RecurringStatus }>> {
  return transitionRecurringSchedule(input, "resume");
}

export async function cancelRecurringSchedule(
  input: unknown
): Promise<RecurringActionResult<{ id: string; status: RecurringStatus }>> {
  return transitionRecurringSchedule(input, "cancel");
}

const SERVER_MAX_BATCH_SIZE = 50;
const SERVER_MAX_TOTAL_OCCURRENCES = 100;

export async function generateRecurringTransactions(
  input: unknown = {}
): Promise<RecurringActionResult<GenerationResult>> {
  let user: Awaited<ReturnType<typeof getOrCreateUser>>;

  try {
    user = await getOrCreateUser();
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Generate recurring transactions user lookup failed:", error);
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

  const parsed = generateOccurrencesSchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid generation request.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  // The reference date is derived server-side using the UTC date-only convention.
  // A client-supplied targetDate is validated for schema conformance but never
  // trusted as the generation reference date.
  const referenceDate = new Date().toISOString().split("T")[0];

  try {
    const result = await generateDueRecurringTransactionsForUser(
      user.id,
      referenceDate,
      SERVER_MAX_BATCH_SIZE,
      SERVER_MAX_TOTAL_OCCURRENCES
    );

    if (result.generatedCount > 0) {
      try {
        revalidatePath("/dashboard");
      } catch (err) {
        console.error("Dashboard revalidation failed:", err);
      }
    }

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    console.error("Generate recurring transactions failed:", error);
    return {
      success: false,
      error: "Unable to generate recurring transactions. Please try again.",
    };
  }
}

const UPCOMING_MAX_SCHEDULES = 50;
const UPCOMING_LOOKAHEAD_DAYS = 90;
const UPCOMING_MAX_RESULTS = 100;

function addDaysToIso(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split("T")[0].split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return result.toISOString().split("T")[0];
}

export async function getUpcomingRecurringPayments(
  input: unknown = {}
): Promise<RecurringActionResult<UpcomingRecurringPayment[]>> {
  let user: Awaited<ReturnType<typeof getOrCreateUser>>;

  try {
    user = await getOrCreateUser();
  } catch (error) {
    if (isRedirectError(error)) throw error;
    console.error("Get upcoming recurring payments user lookup failed:", error);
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

  const parsed = recurringQuerySchema.safeParse(input);

  if (!parsed.success) {
    return {
      success: false,
      error: "Invalid upcoming payments filters.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { frequency } = parsed.data;

  // The reference date is derived server-side using the UTC date-only convention.
  // A client-supplied date is never trusted as the generation reference date.
  const referenceDate = new Date().toISOString().split("T")[0];
  const rangeStart = referenceDate;
  const rangeEnd = addDaysToIso(referenceDate, UPCOMING_LOOKAHEAD_DAYS);

  try {
    const schedules = await prisma.recurringTransaction.findMany({
      where: {
        userId: user.id,
        status: "ACTIVE",
        ...(frequency ? { frequency } : {}),
      },
      take: UPCOMING_MAX_SCHEDULES,
      orderBy: [{ nextRunAt: "asc" }, { id: "asc" }],
    });

    const upcoming: UpcomingRecurringPayment[] = [];

    for (const schedule of schedules) {
      const rule: ScheduleRule = {
        startDate: schedule.startDate,
        frequency: schedule.frequency as RecurringFrequency,
        interval: schedule.interval,
        endDate: schedule.endDate ?? undefined,
        status: schedule.status as "ACTIVE" | "PAUSED" | "CANCELLED",
      };

      const dates = generateOccurrencesInRange(rule, rangeStart, rangeEnd);

      for (const dueDate of dates) {
        upcoming.push({
          id: schedule.id,
          title: schedule.title,
          amount: schedule.amount.toString(),
          type: schedule.type as RecurringType,
          category: schedule.category,
          frequency: schedule.frequency as RecurringFrequency,
          dueDate,
        });
      }
    }

    upcoming.sort((a, b) => {
      if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });

    return {
      success: true,
      data: upcoming.slice(0, UPCOMING_MAX_RESULTS),
    };
  } catch (error) {
    console.error("Get upcoming recurring payments failed:", error);
    return {
      success: false,
      error: "Unable to retrieve upcoming recurring payments.",
    };
  }
}
