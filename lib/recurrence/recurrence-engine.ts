import type { RecurringFrequency } from "@/types/recurring";

export type ScheduleRule = {
  startDate: Date;
  frequency: RecurringFrequency;
  interval: number;
  endDate?: Date | null;
  status: "ACTIVE" | "PAUSED" | "CANCELLED";
};

export function parseDateOnly(dateStr: string | Date): Date {
  if (dateStr instanceof Date) {
    return new Date(Date.UTC(dateStr.getUTCFullYear(), dateStr.getUTCMonth(), dateStr.getUTCDate()));
  }
  const [year, month, day] = dateStr.split("T")[0].split("-").map(Number);
  if (!year || !month || !day || isNaN(year) || isNaN(month) || isNaN(day)) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatDateOnly(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

export function getLastDayOfMonth(year: number, monthIndex: number): number {
  // monthIndex 0-11. day 0 of next month is last day of current month.
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/**
 * Calculates the Nth occurrence from an original anchor date according to frequency and interval.
 * Uses anchor day preservation to prevent month-end drift.
 */
export function calculateOccurrenceDate(
  anchorDate: Date,
  frequency: RecurringFrequency,
  interval: number,
  occurrenceIndex: number
): Date {
  const year = anchorDate.getUTCFullYear();
  const month = anchorDate.getUTCMonth();
  const day = anchorDate.getUTCDate();

  switch (frequency) {
    case "WEEKLY": {
      const result = new Date(anchorDate.getTime());
      result.setUTCDate(result.getUTCDate() + 7 * interval * occurrenceIndex);
      return result;
    }
    case "BIWEEKLY": {
      const result = new Date(anchorDate.getTime());
      result.setUTCDate(result.getUTCDate() + 14 * interval * occurrenceIndex);
      return result;
    }
    case "MONTHLY": {
      const totalMonths = month + interval * occurrenceIndex;
      const targetYear = year + Math.floor(totalMonths / 12);
      const targetMonthIndex = totalMonths % 12;
      const lastDay = getLastDayOfMonth(targetYear, targetMonthIndex);
      const targetDay = Math.min(day, lastDay);
      return new Date(Date.UTC(targetYear, targetMonthIndex, targetDay));
    }
    case "YEARLY": {
      const targetYear = year + interval * occurrenceIndex;
      // Handle February 29 leap year anchor in non-leap target years
      let targetMonthIndex = month;
      let targetDay = day;
      if (month === 1 && day === 29 && !isLeapYear(targetYear)) {
        targetMonthIndex = 1; // February
        targetDay = 28;
      }
      return new Date(Date.UTC(targetYear, targetMonthIndex, targetDay));
    }
    default:
      throw new Error(`Unsupported frequency: ${frequency}`);
  }
}

/**
 * Generates all scheduled occurrence dates between rangeStart and rangeEnd (inclusive)
 * for a given schedule rule, starting from its startDate anchor.
 */
export function generateOccurrencesInRange(
  rule: ScheduleRule,
  rangeStart: string | Date,
  rangeEnd: string | Date,
  maxIterations: number = 1200
): string[] {
  if (rule.status === "PAUSED" || rule.status === "CANCELLED") {
    return [];
  }

  const start = parseDateOnly(rangeStart);
  const end = parseDateOnly(rangeEnd);
  const anchor = parseDateOnly(rule.startDate);
  const schedEndDate = rule.endDate ? parseDateOnly(rule.endDate) : null;

  if (start > end) {
    return [];
  }

  const results: string[] = [];
  let index = 0;

  while (index < maxIterations) {
    const occurrence = calculateOccurrenceDate(anchor, rule.frequency, rule.interval, index);

    if (schedEndDate && occurrence > schedEndDate) {
      break;
    }

    if (occurrence > end) {
      break;
    }

    if (occurrence >= start) {
      results.push(formatDateOnly(occurrence));
    }

    index++;
  }

  return results;
}

/**
 * Determines the next due run date after or equal to the reference date.
 */
export function calculateNextRunAt(
  rule: ScheduleRule,
  referenceDate: string | Date = new Date()
): string | null {
  if (rule.status === "PAUSED" || rule.status === "CANCELLED") {
    return null;
  }

  const ref = parseDateOnly(referenceDate);
  const anchor = parseDateOnly(rule.startDate);
  const schedEndDate = rule.endDate ? parseDateOnly(rule.endDate) : null;

  let index = 0;
  const maxIterations = 1200;

  while (index < maxIterations) {
    const occurrence = calculateOccurrenceDate(anchor, rule.frequency, rule.interval, index);

    if (schedEndDate && occurrence > schedEndDate) {
      return null;
    }

    if (occurrence >= ref) {
      return formatDateOnly(occurrence);
    }

    index++;
  }

  return null;
}
