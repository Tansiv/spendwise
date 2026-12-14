import { describe, expect, it } from "vitest";
import {
  calculateOccurrenceDate,
  generateOccurrencesInRange,
  calculateNextRunAt,
  parseDateOnly,
  formatDateOnly,
  ScheduleRule,
} from "../../lib/recurrence/recurrence-engine";

describe("Recurrence Calculation Engine", () => {
  it("rejects malformed calendar dates instead of normalizing them into another day", () => {
    expect(() => parseDateOnly("2026-02-30")).toThrow("Invalid date string");
    expect(() => parseDateOnly("2026-2-03")).toThrow("Invalid date string");
    expect(formatDateOnly(parseDateOnly(new Date("2026-12-01T23:00:00-08:00")))).toBe("2026-12-02");
  });

  describe("Weekly recurrence", () => {
    it("advances by exactly 7 days per interval", () => {
      const anchor = parseDateOnly("2026-06-01"); // Monday
      const occ0 = calculateOccurrenceDate(anchor, "WEEKLY", 1, 0);
      const occ1 = calculateOccurrenceDate(anchor, "WEEKLY", 1, 1);
      const occ2 = calculateOccurrenceDate(anchor, "WEEKLY", 1, 2);

      expect(formatDateOnly(occ0)).toBe("2026-06-01");
      expect(formatDateOnly(occ1)).toBe("2026-06-08");
      expect(formatDateOnly(occ2)).toBe("2026-06-15");
    });

    it("respects weekly interval greater than one", () => {
      const anchor = parseDateOnly("2026-06-01");
      const occ0 = calculateOccurrenceDate(anchor, "WEEKLY", 2, 0);
      const occ1 = calculateOccurrenceDate(anchor, "WEEKLY", 2, 1);

      expect(formatDateOnly(occ0)).toBe("2026-06-01");
      expect(formatDateOnly(occ1)).toBe("2026-06-15");
    });
  });

  describe("Biweekly & Monthly recurrence", () => {
    it("advances by 14 days for biweekly", () => {
      const anchor = parseDateOnly("2026-06-01");
      const occ0 = calculateOccurrenceDate(anchor, "BIWEEKLY", 1, 0);
      const occ1 = calculateOccurrenceDate(anchor, "BIWEEKLY", 1, 1);
      expect(formatDateOnly(occ0)).toBe("2026-06-01");
      expect(formatDateOnly(occ1)).toBe("2026-06-15");
    });

    it("preserves monthly anchor day and handles month-end clamping without drift", () => {
      const anchor2026 = parseDateOnly("2026-01-31");
      expect(formatDateOnly(calculateOccurrenceDate(anchor2026, "MONTHLY", 1, 0))).toBe("2026-01-31");
      expect(formatDateOnly(calculateOccurrenceDate(anchor2026, "MONTHLY", 1, 1))).toBe("2026-02-28");
      expect(formatDateOnly(calculateOccurrenceDate(anchor2026, "MONTHLY", 1, 2))).toBe("2026-03-31");

      const anchor2024 = parseDateOnly("2024-01-31");
      expect(formatDateOnly(calculateOccurrenceDate(anchor2024, "MONTHLY", 1, 1))).toBe("2024-02-29");
      expect(formatDateOnly(calculateOccurrenceDate(anchor2024, "MONTHLY", 1, 2))).toBe("2024-03-31");
    });
  });

  describe("Yearly recurrence & leap years", () => {
    it("handles February 29 yearly rules correctly", () => {
      const anchor = parseDateOnly("2024-02-29");
      expect(formatDateOnly(calculateOccurrenceDate(anchor, "YEARLY", 1, 0))).toBe("2024-02-29");
      expect(formatDateOnly(calculateOccurrenceDate(anchor, "YEARLY", 1, 1))).toBe("2025-02-28");
      expect(formatDateOnly(calculateOccurrenceDate(anchor, "YEARLY", 1, 4))).toBe("2028-02-29");
    });
  });

  describe("Range generation & status handling", () => {
    it("generates occurrences within range and respects end date and status", () => {
      const rule: ScheduleRule = {
        startDate: parseDateOnly("2026-01-01"),
        frequency: "MONTHLY",
        interval: 1,
        endDate: parseDateOnly("2026-03-15"),
        status: "ACTIVE",
      };

      const results = generateOccurrencesInRange(rule, "2026-01-01", "2026-06-01");
      expect(results).toEqual(["2026-01-01", "2026-02-01", "2026-03-01"]);

      const pausedRule: ScheduleRule = { ...rule, status: "PAUSED" };
      expect(generateOccurrencesInRange(pausedRule, "2026-01-01", "2026-06-01")).toEqual([]);
    });

    it("calculates next run at date correctly", () => {
      const rule: ScheduleRule = {
        startDate: parseDateOnly("2026-01-01"),
        frequency: "MONTHLY",
        interval: 1,
        status: "ACTIVE",
      };

      expect(calculateNextRunAt(rule, "2026-03-15")).toBe("2026-04-01");
      expect(calculateNextRunAt({ ...rule, status: "CANCELLED" }, "2026-03-15")).toBeNull();
    });
  });
});
