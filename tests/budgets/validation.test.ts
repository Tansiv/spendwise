import { describe, expect, it } from "vitest";
import { budgetInputSchema } from "@/lib/validations/budget";

describe("Budget Validation", () => {
  it("validates correct monthly budget input", () => {
    const result = budgetInputSchema.safeParse({
      category: "Food",
      amount: "500.00",
      month: 12,
      year: 2026,
    });
    expect(result.success).toBe(true);
  });

  it("validates correct yearly budget input (month = 0)", () => {
    const result = budgetInputSchema.safeParse({
      category: "Housing",
      amount: "12000.00",
      month: 0,
      year: 2026,
    });
    expect(result.success).toBe(true);
  });

  it("rejects negative or zero amounts", () => {
    const zeroResult = budgetInputSchema.safeParse({
      category: "Food",
      amount: "0",
      month: 5,
      year: 2026,
    });
    expect(zeroResult.success).toBe(false);

    const negativeResult = budgetInputSchema.safeParse({
      category: "Food",
      amount: "-100",
      month: 5,
      year: 2026,
    });
    expect(negativeResult.success).toBe(false);
  });

  it("rejects invalid months (< 0 or > 12)", () => {
    const lowResult = budgetInputSchema.safeParse({
      category: "Food",
      amount: "100",
      month: -1,
      year: 2026,
    });
    expect(lowResult.success).toBe(false);

    const highResult = budgetInputSchema.safeParse({
      category: "Food",
      amount: "100",
      month: 13,
      year: 2026,
    });
    expect(highResult.success).toBe(false);
  });

  it("rejects missing category", () => {
    const result = budgetInputSchema.safeParse({
      category: "",
      amount: "100",
      month: 5,
      year: 2026,
    });
    expect(result.success).toBe(false);
  });
});
