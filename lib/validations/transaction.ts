
import { z } from "zod";

// Supported transaction types.
export const transactionTypeSchema = z.enum([
  "income",
  "expense",
]);

// Validate transaction data before it reaches the database.
export const createTransactionSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Transaction title is required.")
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

    type: transactionTypeSchema,

    category: z
      .string()
      .trim()
      .min(1, "Category is required.")
      .max(50, "Category cannot exceed 50 characters."),

    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters.")
      .optional(),

    date: z.iso.date({
      error: "Enter a valid transaction date.",
    }),
  })
  .strict();

// Export the inferred TypeScript type for reuse.
export type CreateTransactionInput = z.infer<
  typeof createTransactionSchema
>;

export const updateTransactionSchema = z
  .object({
    id: z.string().min(1, "Transaction ID is required."),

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

    type: transactionTypeSchema.optional(),

    category: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .optional(),

    description: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional(),

    date: z.iso.date().optional(),
  })
  .strict()
  .refine(
    (data) =>
      Object.keys(data).some((key) => key !== "id"),
    "At least one field must be updated."
  );

export type UpdateTransactionInput = z.infer<
  typeof updateTransactionSchema
>;
