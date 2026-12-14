import { describe, expect, it } from "vitest";
import {
  calculateFirstOccurrenceIndexAtOrAfter,
  calculateOccurrenceDate,
  parseDateOnly,
  formatDateOnly,
} from "../../lib/recurrence/recurrence-engine";

describe("calculateFirstOccurrenceIndexAtOrAfter", () => {
  const assertInvariants = (
    anchor: Date,
    frequency: "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "YEARLY",
    interval: number,
    targetDate: Date,
    expectedIndex: number
  ) => {
    const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, frequency, interval, targetDate);
    expect(index).toBe(expectedIndex);

    const occurrenceDate = calculateOccurrenceDate(anchor, frequency, interval, index);
    expect(occurrenceDate.getTime()).toBeGreaterThanOrEqual(targetDate.getTime());

    if (index > 0) {
      const prevDate = calculateOccurrenceDate(anchor, frequency, interval, index - 1);
      expect(prevDate.getTime()).toBeLessThan(targetDate.getTime());
    }
  };

  describe("WEEKLY", () => {
    it("target before anchor returns 0", () => {
      const anchor = parseDateOnly("2026-06-15");
      const target = parseDateOnly("2026-06-01");
      assertInvariants(anchor, "WEEKLY", 1, target, 0);
    });

    it("target equal to anchor returns 0", () => {
      const anchor = parseDateOnly("2026-06-15");
      const target = parseDateOnly("2026-06-15");
      assertInvariants(anchor, "WEEKLY", 1, target, 0);
    });

    it("target between occurrences", () => {
      const anchor = parseDateOnly("2026-06-01"); // Monday
      const target = parseDateOnly("2026-06-05"); // Friday
      assertInvariants(anchor, "WEEKLY", 1, target, 1); // Next Monday 2026-06-08
    });

    it("target exactly on occurrence", () => {
      const anchor = parseDateOnly("2026-06-01");
      const target = parseDateOnly("2026-06-08"); // Next Monday
      assertInvariants(anchor, "WEEKLY", 1, target, 1);
    });

    it("interval greater than one", () => {
      const anchor = parseDateOnly("2026-06-01");
      const target = parseDateOnly("2026-06-10");
      assertInvariants(anchor, "WEEKLY", 2, target, 1); // Every 2 weeks: 06-01, 06-15...
    });

    it("target several weeks after anchor", () => {
      const anchor = parseDateOnly("2026-01-01");
      const target = parseDateOnly("2026-06-15");
      const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, "WEEKLY", 1, target);
      const occDate = calculateOccurrenceDate(anchor, "WEEKLY", 1, index);
      expect(occDate.getTime()).toBeGreaterThanOrEqual(target.getTime());
      if (index > 0) {
        const prev = calculateOccurrenceDate(anchor, "WEEKLY", 1, index - 1);
        expect(prev.getTime()).toBeLessThan(target.getTime());
      }
    });
  });

  describe("BIWEEKLY", () => {
    it("target before anchor returns 0", () => {
      const anchor = parseDateOnly("2026-06-15");
      const target = parseDateOnly("2026-06-01");
      assertInvariants(anchor, "BIWEEKLY", 1, target, 0);
    });

    it("target equal to anchor returns 0", () => {
      const anchor = parseDateOnly("2026-06-15");
      const target = parseDateOnly("2026-06-15");
      assertInvariants(anchor, "BIWEEKLY", 1, target, 0);
    });

    it("target between occurrences", () => {
      const anchor = parseDateOnly("2026-06-01");
      const target = parseDateOnly("2026-06-10");
      assertInvariants(anchor, "BIWEEKLY", 1, target, 1); // Next 2026-06-15
    });

    it("interval greater than one", () => {
      const anchor = parseDateOnly("2026-06-01");
      const target = parseDateOnly("2026-06-20");
      assertInvariants(anchor, "BIWEEKLY", 2, target, 1); // Every 4 weeks: 06-01, 06-29...
    });
  });

  describe("MONTHLY", () => {
    it("target before anchor returns 0", () => {
      const anchor = parseDateOnly("2026-06-15");
      const target = parseDateOnly("2026-01-01");
      assertInvariants(anchor, "MONTHLY", 1, target, 0);
    });

    it("target equal to anchor returns 0", () => {
      const anchor = parseDateOnly("2026-06-15");
      const target = parseDateOnly("2026-06-15");
      assertInvariants(anchor, "MONTHLY", 1, target, 0);
    });

    it("target between occurrences (same month)", () => {
      const anchor = parseDateOnly("2026-06-05");
      const target = parseDateOnly("2026-06-20");
      assertInvariants(anchor, "MONTHLY", 1, target, 1); // Next month 2026-07-05
    });

    it("target exactly on occurrence", () => {
      const anchor = parseDateOnly("2026-06-05");
      const target = parseDateOnly("2026-07-05");
      assertInvariants(anchor, "MONTHLY", 1, target, 1);
    });

    it("January 29 anchor", () => {
      const anchor = parseDateOnly("2026-01-29");
      const target = parseDateOnly("2026-03-15");
      assertInvariants(anchor, "MONTHLY", 1, target, 2); // 2026-03-29
    });

    it("January 30 anchor", () => {
      const anchor = parseDateOnly("2026-01-30");
      const target = parseDateOnly("2026-03-15");
      assertInvariants(anchor, "MONTHLY", 1, target, 2); // 2026-03-30
    });

    it("January 31 anchor clamps to month-end", () => {
      const anchor = parseDateOnly("2026-01-31");
      const target = parseDateOnly("2026-03-15");
      const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, "MONTHLY", 1, target);
      const occDate = calculateOccurrenceDate(anchor, "MONTHLY", 1, index);
      expect(formatDateOnly(occDate)).toBe("2026-03-31");
      expect(occDate.getTime()).toBeGreaterThanOrEqual(target.getTime());
    });

    it("February 28 anchor (non-leap)", () => {
      const anchor = parseDateOnly("2026-02-28");
      const target = parseDateOnly("2026-04-15");
      assertInvariants(anchor, "MONTHLY", 1, target, 2); // 2026-04-28
    });

    it("February 29 anchor (leap year)", () => {
      const anchor = parseDateOnly("2024-02-29");
      const target = parseDateOnly("2024-04-15");
      const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, "MONTHLY", 1, target);
      const occDate = calculateOccurrenceDate(anchor, "MONTHLY", 1, index);
      expect(formatDateOnly(occDate)).toBe("2024-04-29");
    });

    it("interval greater than one", () => {
      const anchor = parseDateOnly("2026-01-15");
      const target = parseDateOnly("2026-05-20");
      assertInvariants(anchor, "MONTHLY", 3, target, 2); // Every 3 months: Jan, Apr, Jul... -> Jul 15
    });

    it("stale nextRunAt pointer (target years after anchor)", () => {
      const anchor = parseDateOnly("2024-01-15");
      const target = parseDateOnly("2026-06-20");
      const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, "MONTHLY", 1, target);
      const occDate = calculateOccurrenceDate(anchor, "MONTHLY", 1, index);
      expect(formatDateOnly(occDate)).toBe("2026-07-15");
      expect(occDate.getTime()).toBeGreaterThanOrEqual(target.getTime());
    });

    it("stale nextRunAt with interval > 1", () => {
      const anchor = parseDateOnly("2024-01-15");
      const target = parseDateOnly("2026-06-20");
      const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, "MONTHLY", 3, target);
      const occDate = calculateOccurrenceDate(anchor, "MONTHLY", 3, index);
      // Every 3 months: Jan, Apr, Jul, Oct... 2024, 2025, 2026
      // 2026-07-15 is the first on or after 2026-06-20
      expect(formatDateOnly(occDate)).toBe("2026-07-15");
    });
  });

  describe("YEARLY", () => {
    it("target before anchor returns 0", () => {
      const anchor = parseDateOnly("2026-06-15");
      const target = parseDateOnly("2024-01-01");
      assertInvariants(anchor, "YEARLY", 1, target, 0);
    });

    it("target equal to anchor returns 0", () => {
      const anchor = parseDateOnly("2026-06-15");
      const target = parseDateOnly("2026-06-15");
      assertInvariants(anchor, "YEARLY", 1, target, 0);
    });

    it("target between occurrences (same year, before anchor month/day)", () => {
      const anchor = parseDateOnly("2026-06-15");
      const target = parseDateOnly("2026-01-01");
      assertInvariants(anchor, "YEARLY", 1, target, 0); // Same year, anchor is first occurrence
    });

    it("target between occurrences (same year, after anchor month/day)", () => {
      const anchor = parseDateOnly("2026-06-15");
      const target = parseDateOnly("2026-08-01");
      assertInvariants(anchor, "YEARLY", 1, target, 1); // Next year 2027-06-15
    });

    it("target exactly on occurrence", () => {
      const anchor = parseDateOnly("2026-06-15");
      const target = parseDateOnly("2027-06-15");
      assertInvariants(anchor, "YEARLY", 1, target, 1);
    });

    it("February 29 anchor in leap year, target in non-leap year", () => {
      const anchor = parseDateOnly("2024-02-29");
      const target = parseDateOnly("2025-02-28");
      const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, "YEARLY", 1, target);
      const occDate = calculateOccurrenceDate(anchor, "YEARLY", 1, index);
      // 2025 is not leap, so Feb 29 becomes Feb 28
      expect(formatDateOnly(occDate)).toBe("2025-02-28");
      expect(occDate.getTime()).toBeGreaterThanOrEqual(target.getTime());
    });

    it("February 29 anchor, target on Feb 28 non-leap (exact match)", () => {
      const anchor = parseDateOnly("2024-02-29");
      const target = parseDateOnly("2025-02-28");
      assertInvariants(anchor, "YEARLY", 1, target, 1);
    });

    it("February 29 anchor, target after Feb 28 in non-leap year", () => {
      const anchor = parseDateOnly("2024-02-29");
      const target = parseDateOnly("2025-03-01");
      const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, "YEARLY", 1, target);
      const occDate = calculateOccurrenceDate(anchor, "YEARLY", 1, index);
      // Next occurrence is 2026-02-28
      expect(formatDateOnly(occDate)).toBe("2026-02-28");
    });

    it("February 29 anchor, interval 4 (leap to leap)", () => {
      const anchor = parseDateOnly("2024-02-29");
      const target = parseDateOnly("2027-01-01");
      const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, "YEARLY", 4, target);
      const occDate = calculateOccurrenceDate(anchor, "YEARLY", 4, index);
      // Every 4 years: 2024, 2028... target 2027 -> 2028-02-29
      expect(formatDateOnly(occDate)).toBe("2028-02-29");
    });

    it("interval greater than one", () => {
      const anchor = parseDateOnly("2024-06-15");
      const target = parseDateOnly("2027-01-01");
      assertInvariants(anchor, "YEARLY", 2, target, 2); // Every 2 years: 2024, 2026, 2028... -> 2028-06-15
    });

    it("stale nextRunAt pointer (target years after anchor)", () => {
      const anchor = parseDateOnly("2020-06-15");
      const target = parseDateOnly("2026-08-01");
      const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, "YEARLY", 1, target);
      const occDate = calculateOccurrenceDate(anchor, "YEARLY", 1, index);
      // 2020, 2021... 2026-06-15 is before target, next is 2027-06-15
      expect(formatDateOnly(occDate)).toBe("2027-06-15");
    });

    it("stale nextRunAt with interval > 1", () => {
      const anchor = parseDateOnly("2020-06-15");
      const target = parseDateOnly("2026-08-01");
      const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, "YEARLY", 2, target);
      const occDate = calculateOccurrenceDate(anchor, "YEARLY", 2, index);
      // Every 2 years: 2020, 2022, 2024, 2026, 2028...
      // 2026-06-15 < target, next is 2028-06-15
      expect(formatDateOnly(occDate)).toBe("2028-06-15");
    });

    it("leap year transition: anchor Feb 29 2024, target Feb 29 2028", () => {
      const anchor = parseDateOnly("2024-02-29");
      const target = parseDateOnly("2028-02-29");
      assertInvariants(anchor, "YEARLY", 1, target, 4);
    });

    it("target several years after anchor with interval 1", () => {
      const anchor = parseDateOnly("2020-01-15");
      const target = parseDateOnly("2026-06-20");
      const index = calculateFirstOccurrenceIndexAtOrAfter(anchor, "YEARLY", 1, target);
      const occDate = calculateOccurrenceDate(anchor, "YEARLY", 1, index);
      expect(formatDateOnly(occDate)).toBe("2027-01-15");
    });
  });
});