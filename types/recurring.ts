import type { CreateRecurringScheduleInput } from "@/lib/validations/recurring";

export type RecurringFrequency = "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "YEARLY";
export type RecurringStatus = "ACTIVE" | "PAUSED" | "CANCELLED";
export type OccurrenceStatus = "PENDING" | "PROCESSED" | "SKIPPED" | "DELETED";
export type RecurringType = "INCOME" | "EXPENSE";

export type RecurringSchedule = {
  id: string;
  title: string;
  amount: string;
  type: RecurringType;
  category: string;
  frequency: RecurringFrequency;
  interval: number;
  startDate: string;
  nextRunAt: string;
  endDate: string | null;
  status: RecurringStatus;
  createdAt: string;
  updatedAt: string;
};

export type RecurringOccurrence = {
  id: string;
  recurringTransactionId: string;
  occurrenceDate: string;
  status: OccurrenceStatus;
  createdAt: string;
  updatedAt: string;
};

export type UpcomingRecurringPayment = {
  id: string;
  title: string;
  amount: string;
  type: RecurringType;
  category: string;
  frequency: RecurringFrequency;
  dueDate: string;
};

export type GenerationResult = {
  generatedCount: number;
  generatedTransactions: {
    id: string;
    title: string;
    amount: string;
    date: string;
  }[];
};

export type RecurringFormValues = CreateRecurringScheduleInput;

export type RecurringActionResult<T> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export type SerializedRecurringSchedule = RecurringSchedule;
export type SerializedRecurringOccurrence = RecurringOccurrence;
