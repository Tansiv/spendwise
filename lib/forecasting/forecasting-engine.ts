import { Prisma } from "@prisma/client";
import {
  calculateOccurrenceDate,
  calculateFirstOccurrenceIndexAtOrAfter,
  parseDateOnly,
  formatDateOnly,
} from "@/lib/recurrence/recurrence-engine";
import type { RecurringFrequency } from "@/types/recurring";
import type {
  ForecastRange,
  FinancialPlanningData,
  ForecastTimelineEntry,
  UpcomingFinancialObligation,
  ForecastOccurrenceInput,
} from "@/types/planning";

export type ForecastScheduleInput = {
  id: string;
  title: string;
  amount: Prisma.Decimal | string;
  type: string; // INCOME or EXPENSE
  category: string;
  frequency: string;
  interval: number;
  startDate: Date | string;
  nextRunAt: Date | string; // generation pointer — earliest eligible occurrence
  endDate: Date | string | null;
  status: string; // ACTIVE, PAUSED, CANCELLED
  occurrences: ForecastOccurrenceInput[]; // occurrence-ledger state for this schedule
};

const supportedFrequencies = new Set<RecurringFrequency>([
  "WEEKLY",
  "BIWEEKLY",
  "MONTHLY",
  "YEARLY",
]);

function addDaysToIso(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split("T")[0].split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return formatDateOnly(result);
}

/**
 * Pure deterministic financial forecasting engine.
 * Projects recurring income and expenses over 30, 60, or 90 days.
 * Strictly read-only: no database mutations or occurrence generation.
 *
 * Correctness rules:
 * 1. startDate remains the recurrence anchor; nextRunAt is the generation pointer.
 * 2. Occurrences already represented by an actual Transaction (hasTransaction) are excluded.
 * 3. SKIPPED/DELETED occurrences are excluded.
 * 4. PROCESSED without a linked Transaction is a ledger anomaly — fail closed (excluded).
 * 5. Eligible dates are classified OVERDUE (< referenceDate), DUE_TODAY (== referenceDate),
 *    or UPCOMING (> referenceDate).
 * 6. OVERDUE obligations appear in the obligation list but do not inflate the selected
 *    horizon's summary totals or future daily timeline.
 * 7. Timeline covers only [referenceDate, referenceDate + range - 1] with projected cumulative
 *    net cash flow starting at 0 (no opening balance).
 */
export function computeFinancialForecast(
  range: ForecastRange,
  schedules: ForecastScheduleInput[],
  referenceDateStr: string = formatDateOnly(new Date())
): FinancialPlanningData {
  const refDate = parseDateOnly(referenceDateStr);
  const rangeStartStr = formatDateOnly(refDate);
  const rangeEndStr = addDaysToIso(rangeStartStr, range - 1); // inclusive

  // Future-only timeline, starting at zero projected cumulative net cash flow.
  const timelineMap = new Map<string, { income: Prisma.Decimal; expenses: Prisma.Decimal }>();
  const current = parseDateOnly(rangeStartStr);
  const end = parseDateOnly(rangeEndStr);
  while (current <= end) {
    timelineMap.set(formatDateOnly(current), {
      income: new Prisma.Decimal(0),
      expenses: new Prisma.Decimal(0),
    });
    current.setUTCDate(current.getUTCDate() + 1);
  }

  let totalProjectedIncome = new Prisma.Decimal(0);
  let totalProjectedExpenses = new Prisma.Decimal(0);
  const upcomingObligations: UpcomingFinancialObligation[] = [];

  for (const schedule of schedules) {
    if (schedule.status !== "ACTIVE") {
      continue;
    }

    if (
      !supportedFrequencies.has(schedule.frequency as RecurringFrequency) ||
      !Number.isInteger(schedule.interval) ||
      schedule.interval < 1
    ) {
      throw new Error("Invalid recurring schedule frequency or interval.");
    }
    if (schedule.type !== "INCOME" && schedule.type !== "EXPENSE") {
      throw new Error("Invalid recurring schedule transaction type.");
    }

    const anchor = parseDateOnly(schedule.startDate);
    const pointer = parseDateOnly(schedule.nextRunAt);
    const endDate = schedule.endDate ? parseDateOnly(schedule.endDate) : null;

    // Build occurrence ledger lookup keyed by occurrence date string.
    const occurrenceByDate = new Map<string, ForecastOccurrenceInput>();
    for (const occ of schedule.occurrences) {
      occurrenceByDate.set(occ.occurrenceDate, occ);
    }

    // Jump efficiently to the first occurrence at/after the generation pointer,
    // preserving the startDate anchor without iterating through years of history.
    const effectiveStart = pointer.getTime() > anchor.getTime() ? pointer : anchor;
    const startIndex = calculateFirstOccurrenceIndexAtOrAfter(
      anchor,
      schedule.frequency as RecurringFrequency,
      schedule.interval,
      effectiveStart
    );

    const amountDec = new Prisma.Decimal(schedule.amount);
    if (!amountDec.isFinite() || !amountDec.gt(0) || amountDec.decimalPlaces() > 2) {
      throw new Error("Invalid recurring schedule amount.");
    }
    const isIncome = schedule.type.toUpperCase() === "INCOME";

    let index = startIndex;
    let iterations = 0;
    const MAX_ITERATIONS = 1200;

    while (iterations < MAX_ITERATIONS) {
      const occurrenceDate = calculateOccurrenceDate(
        anchor,
        schedule.frequency as RecurringFrequency,
        schedule.interval,
        index
      );

      if (endDate && occurrenceDate > endDate) {
        break;
      }

      const dateStr = formatDateOnly(occurrenceDate);
      if (dateStr > rangeEndStr) {
        break;
      }

      // Reconcile against the occurrence ledger.
      const occRecord = occurrenceByDate.get(dateStr);
      let eligible = true;

      if (occRecord) {
        if (
          occRecord.status === "PROCESSED" &&
          occRecord.hasTransaction
        ) {
          // Already represented by an actual transaction — exclude to prevent double-counting.
          eligible = false;
        } else if (
          occRecord.status === "PROCESSED" &&
          !occRecord.hasTransaction
        ) {
          // Ledger anomaly: processed but no transaction. Fail closed — do not project.
          eligible = false;
        } else if (occRecord.status === "SKIPPED" || occRecord.status === "DELETED") {
          eligible = false;
        } else if (occRecord.status === "PENDING" && occRecord.hasTransaction) {
          // Pending marker but transaction already exists — exclude.
          eligible = false;
        }
        // PENDING without transaction => eligible (unprocessed obligation).
      }
      // No ledger record => treat as ungenerated PENDING => eligible.

      if (eligible) {
        const isOverdue = occurrenceDate.getTime() < refDate.getTime();
        const isDueToday = occurrenceDate.getTime() === refDate.getTime();

        let status: UpcomingFinancialObligation["status"];
        if (isOverdue) {
          status = "OVERDUE";
        } else if (isDueToday) {
          status = "DUE_TODAY";
        } else {
          status = "UPCOMING";
        }

        // Summary totals describe only the selected horizon, which begins today.
        if (!isOverdue && isIncome) {
          totalProjectedIncome = totalProjectedIncome.plus(amountDec);
        } else if (!isOverdue) {
          totalProjectedExpenses = totalProjectedExpenses.plus(amountDec);
        }

        // Timeline is horizon-only: overdue obligations remain in the status list.
        if (!isOverdue && timelineMap.has(dateStr)) {
          const entry = timelineMap.get(dateStr)!;
          if (isIncome) {
            entry.income = entry.income.plus(amountDec);
          } else {
            entry.expenses = entry.expenses.plus(amountDec);
          }
        }

        upcomingObligations.push({
          id: schedule.id,
          title: schedule.title,
          amount: amountDec.toFixed(2),
          type: isIncome ? "INCOME" : "EXPENSE",
          category: schedule.category,
          dueDate: dateStr,
          status,
        });
      }

      index++;
      iterations++;
    }

    if (iterations === MAX_ITERATIONS) {
      const nextOccurrence = calculateOccurrenceDate(
        anchor,
        schedule.frequency as RecurringFrequency,
        schedule.interval,
        index
      );
      if (
        (!endDate || nextOccurrence <= endDate) &&
        formatDateOnly(nextOccurrence) <= rangeEndStr
      ) {
        throw new Error("Recurring schedule backlog exceeds the forecast limit.");
      }
    }
  }

  // Sort upcoming obligations chronologically by dueDate, then id.
  upcomingObligations.sort((a, b) => {
    if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  // Build future-only timeline with projected cumulative net cash flow.
  const timeline: ForecastTimelineEntry[] = [];
  let cumulativeNet = new Prisma.Decimal(0);

  const sortedDates = Array.from(timelineMap.keys()).sort();
  for (const date of sortedDates) {
    const entry = timelineMap.get(date)!;
    const dayNet = entry.income.minus(entry.expenses);
    cumulativeNet = cumulativeNet.plus(dayNet);

    timeline.push({
      date,
      projectedIncome: entry.income.toFixed(2),
      projectedExpenses: entry.expenses.toFixed(2),
      projectedCumulativeNetCashFlow: cumulativeNet.toFixed(2),
    });
  }

  const projectedNetCashFlow = totalProjectedIncome.minus(totalProjectedExpenses);

  return {
    range,
    summary: {
      projectedIncome: totalProjectedIncome.toFixed(2),
      projectedExpenses: totalProjectedExpenses.toFixed(2),
      projectedNetCashFlow: projectedNetCashFlow.toFixed(2),
      projectedCumulativeNetCashFlow: cumulativeNet.toFixed(2),
    },
    timeline,
    upcomingObligations,
  };
}
