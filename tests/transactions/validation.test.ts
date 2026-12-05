import { describe, expect, it } from "vitest";

import {
  createTransactionSchema,
  updateTransactionSchema,
} from "../../lib/validations/transaction";

describe("Create transaction validation", () => {
  const validTransaction = {
    title: "Groceries",
    amount: "125.50",
    type: "expense",
    category: "Food",
    description: "Weekly groceries",
    date: "2026-12-02",
  };

  it("accepts valid transaction data", () => {
    expect(createTransactionSchema.safeParse(validTransaction).success).toBe(true);
  });

  it("rejects a zero amount", () => {
    expect(
      createTransactionSchema.safeParse({ ...validTransaction, amount: "0" }).success
    ).toBe(false);
  });

  it("rejects a negative amount", () => {
    expect(
      createTransactionSchema.safeParse({ ...validTransaction, amount: "-10" }).success
    ).toBe(false);
  });

  it("rejects more than two decimal places", () => {
    expect(
      createTransactionSchema.safeParse({ ...validTransaction, amount: "10.999" }).success
    ).toBe(false);
  });

  it("rejects an unsupported transaction type", () => {
    expect(
      createTransactionSchema.safeParse({ ...validTransaction, type: "transfer" }).success
    ).toBe(false);
  });

  it("rejects an empty title", () => {
    expect(
      createTransactionSchema.safeParse({ ...validTransaction, title: "" }).success
    ).toBe(false);
  });

  it("rejects an invalid calendar date", () => {
    expect(
      createTransactionSchema.safeParse({ ...validTransaction, date: "2026-02-30" }).success
    ).toBe(false);
  });

  it("rejects unknown fields in create requests", () => {
    expect(
      createTransactionSchema.safeParse({
        ...validTransaction,
        unexpectedField: "hack",
      }).success
    ).toBe(false);
  });
});

describe("Update transaction validation", () => {
  it("accepts a valid partial update", () => {
    expect(
      updateTransactionSchema.safeParse({
        id: "transaction_123",
        title: "Updated groceries",
      }).success
    ).toBe(true);
  });

  it("rejects an update containing only an ID", () => {
    expect(
      updateTransactionSchema.safeParse({ id: "transaction_123" }).success
    ).toBe(false);
  });

  it("rejects an invalid update amount", () => {
    expect(
      updateTransactionSchema.safeParse({
        id: "transaction_123",
        amount: "-50",
      }).success
    ).toBe(false);
  });

  it("rejects unknown fields in update requests", () => {
    expect(
      updateTransactionSchema.safeParse({
        id: "transaction_123",
        title: "Updated",
        unexpectedField: "hack",
      }).success
    ).toBe(false);
  });
});
