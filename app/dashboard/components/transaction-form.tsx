
"use client";

import { useState, type FormEvent } from "react";

import { createTransactionSchema } from "@/lib/validations/transaction";
import type { TransactionFormValues } from "@/types/transaction";

type TransactionFormProps = {
  onSubmit: (values: TransactionFormValues) => Promise<void>;
  submitLabel?: string;
  initialValues?: Partial<TransactionFormValues>;
  onCancel?: () => void;
  resetOnSuccess?: boolean;
  idPrefix?: string;
};

function getLocalDateString(): string {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getDefaultValues(): TransactionFormValues {
  return {
    title: "",
    amount: "",
    type: "expense",
    category: "",
    description: "",
    date: getLocalDateString(),
  };
}

export default function TransactionForm({
  onSubmit,
  submitLabel = "Save transaction",
  initialValues,
  onCancel,
  resetOnSuccess = true,
  idPrefix = "transaction",
}: TransactionFormProps) {
  const [values, setValues] = useState<TransactionFormValues>(() => ({
    ...getDefaultValues(),
    ...initialValues,
  }));

  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});

  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const ids = {
    title: `${idPrefix}-title`,
    amount: `${idPrefix}-amount`,
    type: `${idPrefix}-type`,
    category: `${idPrefix}-category`,
    categories: `${idPrefix}-categories`,
    date: `${idPrefix}-date`,
    description: `${idPrefix}-description`,
  };

  function updateField(
    field: keyof TransactionFormValues,
    value: string
  ) {
    setValues((current) => ({
      ...current,
      [field]: value,
    }));

    setFieldErrors((current) => ({
      ...current,
      [field]: undefined,
    }));

    setFormError("");
  }

  function getFieldError(field: keyof TransactionFormValues) {
    return fieldErrors[field]?.[0];
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) return;

    const parsed = createTransactionSchema.safeParse(values);

    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors);
      setFormError("Please correct the highlighted fields.");
      return;
    }

    setFieldErrors({});
    setFormError("");
    setIsSubmitting(true);

    try {
      await onSubmit(parsed.data);

      if (resetOnSuccess) {
        setValues(getDefaultValues());
      }

      setFieldErrors({});
      setFormError("");
    } catch (error) {
      console.error("Transaction form submission failed:", error);

      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to submit the transaction. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {formError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {formError}
        </div>
      )}

      <div>
        <label htmlFor={ids.title} className="mb-2 block text-sm font-medium">
          Transaction title
        </label>

        <input
          id={ids.title}
          name="title"
          type="text"
          maxLength={100}
          required
          value={values.title}
          onChange={(event) => updateField("title", event.target.value)}
          aria-invalid={Boolean(getFieldError("title"))}
          aria-describedby={getFieldError("title") ? `${ids.title}-error` : undefined}
          placeholder="e.g. Monthly salary"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />

        {getFieldError("title") && (
          <p id={`${ids.title}-error`} className="mt-1 text-sm text-red-600">
            {getFieldError("title")}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={ids.amount} className="mb-2 block text-sm font-medium">
            Amount
          </label>

          <input
            id={ids.amount}
            name="amount"
            type="text"
            inputMode="decimal"
            required
            value={values.amount}
            onChange={(event) => updateField("amount", event.target.value)}
            aria-invalid={Boolean(getFieldError("amount"))}
            aria-describedby={getFieldError("amount") ? `${ids.amount}-error` : undefined}
            placeholder="0.00"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />

          {getFieldError("amount") && (
            <p id={`${ids.amount}-error`} className="mt-1 text-sm text-red-600">
              {getFieldError("amount")}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={ids.type} className="mb-2 block text-sm font-medium">
            Transaction type
          </label>

          <select
            id={ids.type}
            name="type"
            value={values.type}
            onChange={(event) => updateField("type", event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor={ids.category} className="mb-2 block text-sm font-medium">
          Category
        </label>

        <input
          id={ids.category}
          name="category"
          type="text"
          list={ids.categories}
          maxLength={50}
          required
          value={values.category}
          onChange={(event) => updateField("category", event.target.value)}
          aria-invalid={Boolean(getFieldError("category"))}
          aria-describedby={getFieldError("category") ? `${ids.category}-error` : undefined}
          placeholder="e.g. Food, Transport, Salary"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />

        <datalist id={ids.categories}>
          <option value="Food" />
          <option value="Transport" />
          <option value="Housing" />
          <option value="Utilities" />
          <option value="Shopping" />
          <option value="Entertainment" />
          <option value="Health" />
          <option value="Education" />
          <option value="Salary" />
          <option value="Freelance" />
          <option value="Other" />
        </datalist>

        {getFieldError("category") && (
          <p id={`${ids.category}-error`} className="mt-1 text-sm text-red-600">
            {getFieldError("category")}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={ids.date} className="mb-2 block text-sm font-medium">
          Transaction date
        </label>

        <input
          id={ids.date}
          name="date"
          type="date"
          required
          value={values.date}
          onChange={(event) => updateField("date", event.target.value)}
          aria-invalid={Boolean(getFieldError("date"))}
          aria-describedby={getFieldError("date") ? `${ids.date}-error` : undefined}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />

        {getFieldError("date") && (
          <p id={`${ids.date}-error`} className="mt-1 text-sm text-red-600">
            {getFieldError("date")}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={ids.description} className="mb-2 block text-sm font-medium">
          Description (optional)
        </label>

        <textarea
          id={ids.description}
          name="description"
          rows={3}
          maxLength={500}
          value={values.description ?? ""}
          onChange={(event) => updateField("description", event.target.value)}
          aria-invalid={Boolean(getFieldError("description"))}
          aria-describedby={
            getFieldError("description") ? `${ids.description}-error` : undefined
          }
          placeholder="Add additional details..."
          className="w-full resize-y rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />

        {getFieldError("description") && (
          <p id={`${ids.description}-error`} className="mt-1 text-sm text-red-600">
            {getFieldError("description")}
          </p>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
