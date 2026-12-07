import { z } from "zod";

export const budgetInputSchema = z.object({
  category: z
    .string()
    .trim()
    .min(1, "Category is required.")
    .max(50, "Category cannot exceed 50 characters."),
  amount: z
    .union([z.string(), z.number()])
    .transform((val) => String(val))
    .refine((val) => !isNaN(Number(val)) && Number(val) > 0, {
      message: "Budget amount must be a positive number.",
    }),
  month: z
    .number()
    .int("Month must be an integer.")
    .min(0, "Month must be between 0 and 12.")
    .max(12, "Month must be between 0 and 12."),
  year: z
    .number()
    .int("Year must be an integer.")
    .min(2000, "Year must be 2000 or later.")
    .max(2100, "Year must be 2100 or earlier."),
});

export type BudgetInput = z.infer<typeof budgetInputSchema>;
