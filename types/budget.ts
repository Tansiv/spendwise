import type { BudgetInput } from "@/lib/validations/budget";

export type Budget = {
  id: string;
  category: string;
  amount: string;
  month: number;
  year: number;
  createdAt: string;
  updatedAt: string;
};

export type BudgetWithSpending = Budget & {
  spent: string;
  remaining: string;
  percentage: number;
  status: "normal" | "warning" | "exceeded";
};

export type BudgetFormValues = BudgetInput;

export type BudgetActionResult<T> =
  | {
      success: true;
      data: T;
    }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };
