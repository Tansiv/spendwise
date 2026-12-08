import { z } from "zod";

export const recurringTypeSchema = z.enum(["INCOME", "EXPENSE"]);
export const recurringFrequencySchema = z.enum(["WEEKLY", "BIWEEKLY", "MONTHLY", "YEARLY"]);
export const recurringStatusSchema = z.enum(["ACTIVE", "PAUSED", "CANCELLED"]);
export const occurrenceStatusSchema = z.enum(["PENDING", "PROCESSED", "SKIPPED", "DELETED"]);

export const createRecurringScheduleSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title is required.")
      .max(100, "Title cannot exceed 100 characters."),

    amount: z
      .string()
      .trim()
      .regex(
        /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/,
        "Enter a valid amount with up to 2 decimal places."
      )
      .refine(
        (value) => Number(value) > 0,
        "Amount must be greater than zero."
      ),

    type: recurringTypeSchema,

    category: z
      .string()
      .trim()
      .min(1, "Category is required.")
      .max(50, "Category cannot exceed 50 characters."),

    frequency: recurringFrequencySchema,

    interval: z.coerce
      .number()
      .int()
      .min(1, "Interval must be at least 1.")
      .max(365, "Interval cannot exceed 365."),

    startDate: z.string().trim().min(1, "Start date is required."),

    endDate: z.string().trim().optional().nullable(),
  })
  .strict()
  .refine(
    (data) => {
      if (!data.endDate) return true;
      const start = new Date(data.startDate);
      const end = new Date(data.endDate);
      if (isNaN(start.getTime()) || isNaN(end.getTime())) return false;
      return end >= start;
    },
    {
      message: "End date must be on or after start date.",
      path: ["endDate"],
    }
  );

export type CreateRecurringScheduleInput = z.infer<
  typeof createRecurringScheduleSchema
>;

export const updateRecurringScheduleSchema = z
  .object({
    id: z.string().min(1, "Schedule ID is required."),

    title: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional(),

    amount: z
      .string()
      .trim()
      .regex(
        /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/,
        "Enter a valid amount with up to 2 decimal places."
      )
      .refine(
        (value) => Number(value) > 0,
        "Amount must be greater than zero."
      )
      .optional(),

    category: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .optional(),

    endDate: z.string().trim().nullable().optional(),
  })
  .strict()
  .refine(
    (data) =>
      Object.keys(data).length > 1 &&
      (data.title !== undefined ||
        data.amount !== undefined ||
        data.category !== undefined ||
        data.endDate !== undefined),
    {
      message: "At least one field must be provided for update.",
      path: ["id"],
    }
  );

export type UpdateRecurringScheduleInput = z.infer<
  typeof updateRecurringScheduleSchema
>;

export const updateRecurringStatusSchema = z
  .object({
    id: z.string().min(1, "Schedule ID is required."),
    status: recurringStatusSchema,
  })
  .strict();

export const generateOccurrencesSchema = z
  .object({
    targetDate: z.string().trim().optional(),
  })
  .strict();

export const recurringQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(10),
    status: recurringStatusSchema.optional(),
    frequency: recurringFrequencySchema.optional(),
  })
  .strict();
