import { describe, expect, it } from "vitest";
import { formatMoney } from "@/lib/financial/format-money";

describe("formatMoney", () => {
  it("formats decimal strings exactly without converting the amount to Number", () => {
    expect(formatMoney("0.10", "USD", "en-US")).toBe("$0.10");
    expect(formatMoney("0.20", "USD", "en-US")).toBe("$0.20");
    expect(formatMoney("9999999999.99", "USD", "en-US")).toBe("$9,999,999,999.99");
    expect(formatMoney("-0.30", "USD", "en-US")).toBe("-$0.30");
  });

  it("rejects malformed monetary strings", () => {
    expect(() => formatMoney("1.005", "USD", "en-US")).toThrow("Invalid decimal amount");
    expect(() => formatMoney("NaN", "USD", "en-US")).toThrow("Invalid decimal amount");
  });
});
