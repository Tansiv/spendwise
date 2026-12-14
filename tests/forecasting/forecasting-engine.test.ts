import { describe, it, expect } from "vitest";
import { Prisma } from "@prisma/client";
import { computeFinancialForecast, ForecastScheduleInput } from "@/lib/forecasting/forecasting-engine";
import type { ForecastOccurrenceInput } from "@/types/planning";

function schedule(input: {
  id: string;
  title: string;
  amount: string | number;
  type: "INCOME" | "EXPENSE";
  category: string;
  frequency: "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "YEARLY";
  interval: number;
  startDate: Date | string;
  nextRunAt: Date | string;
  endDate?: Date | string | null;
  status?: string;
  occurrences?: ForecastOccurrenceInput[];
}): ForecastScheduleInput {
  return {
    id: input.id,
    title: input.title,
    amount: new Prisma.Decimal(String(input.amount)),
    type: input.type,
    category: input.category,
    frequency: input.frequency,
    interval: input.interval,
    startDate: input.startDate,
    nextRunAt: input.nextRunAt,
    endDate: input.endDate ?? null,
    status: input.status ?? "ACTIVE",
    occurrences: input.occurrences ?? [],
  };
}

function occ(
  recurringTransactionId: string,
  occurrenceDate: string,
  status: ForecastOccurrenceInput["status"] = "PENDING",
  hasTransaction: boolean = false
): ForecastOccurrenceInput {
  return { recurringTransactionId, occurrenceDate, status, hasTransaction };
}

describe("Forecasting Engine (Step 15.07.02)", () => {
  const referenceDate = "2026-12-01";

  it("projects recurring income and expenses over 30 days correctly", () => {
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-1",
        title: "Salary",
        amount: "3000.00",
        type: "INCOME",
        category: "Salary",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-05T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-05T00:00:00.000Z"),
      }),
      schedule({
        id: "sch-2",
        title: "Rent",
        amount: "1200.00",
        type: "EXPENSE",
        category: "Housing",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    expect(result.range).toBe(30);
    expect(result.summary.projectedIncome).toBe("3000.00");
    expect(result.summary.projectedExpenses).toBe("1200.00");
    expect(result.summary.projectedNetCashFlow).toBe("1800.00");
    expect(result.summary.projectedCumulativeNetCashFlow).toBe("1800.00");

    expect(result.timeline.length).toBe(30);
    expect(result.upcomingObligations.length).toBe(2);
    expect(result.upcomingObligations[0].dueDate).toBe("2026-12-01");
    expect(result.upcomingObligations[0].status).toBe("DUE_TODAY");
    expect(result.upcomingObligations[1].dueDate).toBe("2026-12-05");
    expect(result.upcomingObligations[1].status).toBe("UPCOMING");
  });

  it.each([30, 60, 90] as const)("uses an inclusive %i day horizon from the server reference date", (range) => {
    const result = computeFinancialForecast(range, [
      schedule({
        id: `weekly-${range}`,
        title: "Weekly expense",
        amount: "1.00",
        type: "EXPENSE",
        category: "Bills",
        frequency: "WEEKLY",
        interval: 1,
        startDate: "2026-12-01",
        nextRunAt: "2026-12-01",
      }),
    ], referenceDate);

    const expectedOccurrences = range === 30 ? 5 : range === 60 ? 9 : 13;
    expect(result.timeline).toHaveLength(range);
    expect(result.timeline[0].date).toBe(referenceDate);
    expect(result.timeline.at(-1)?.date).toBe(
      range === 30 ? "2026-12-30" : range === 60 ? "2027-01-29" : "2027-02-28"
    );
    expect(result.upcomingObligations).toHaveLength(expectedOccurrences);
    expect(result.summary.projectedExpenses).toBe(`${expectedOccurrences}.00`);
  });

  it("excludes PAUSED and CANCELLED schedules from projections", () => {
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-active",
        title: "Active Sub",
        amount: "15.00",
        type: "EXPENSE",
        category: "Subscriptions",
        frequency: "WEEKLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
      }),
      schedule({
        id: "sch-paused",
        title: "Paused Sub",
        amount: "50.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "WEEKLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        status: "PAUSED",
      }),
      schedule({
        id: "sch-cancelled",
        title: "Cancelled Sub",
        amount: "100.00",
        type: "EXPENSE",
        category: "Insurance",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        status: "CANCELLED",
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    expect(result.summary.projectedExpenses).toBe("75.00"); // 5 weekly occurrences of $15
    expect(result.upcomingObligations.every((o) => o.id === "sch-active")).toBe(true);
  });

  it("respects schedule endDate boundary", () => {
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-ending",
        title: "Temp Loan",
        amount: "200.00",
        type: "EXPENSE",
        category: "Debt",
        frequency: "WEEKLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-10T00:00:00.000Z"),
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    expect(result.upcomingObligations.length).toBe(2);
    expect(result.upcomingObligations[0].dueDate).toBe("2026-12-01");
    expect(result.upcomingObligations[1].dueDate).toBe("2026-12-08");
    expect(result.summary.projectedExpenses).toBe("400.00");
  });

  it("respects nextRunAt as the earliest eligible occurrence pointer", () => {
    // Anchor Dec 1 weekly, but generation pointer is Dec 15.
    // Forecast must start at Dec 15, skipping Dec 1 and Dec 8.
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-pointer",
        title: "Rent",
        amount: "1200.00",
        type: "EXPENSE",
        category: "Housing",
        frequency: "WEEKLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-15T00:00:00.000Z"),
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    expect(result.upcomingObligations.length).toBe(3);
    expect(result.upcomingObligations.map((o) => o.dueDate)).toEqual([
      "2026-12-15",
      "2026-12-22",
      "2026-12-29",
    ]);
    expect(result.upcomingObligations[0].status).toBe("UPCOMING");
    expect(result.summary.projectedExpenses).toBe("3600.00");
    // Dec 1 and Dec 8 must not appear (before the pointer).
    expect(result.upcomingObligations.some((o) => o.dueDate === "2026-12-01")).toBe(false);
    expect(result.upcomingObligations.some((o) => o.dueDate === "2026-12-08")).toBe(false);
  });

  it("excludes occurrences already represented by an actual transaction (dedup)", () => {
    // Weekly Dec 1; Dec 1 already generated (has transaction) → exclude.
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-dedup",
        title: "Weekly Bill",
        amount: "100.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "WEEKLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        occurrences: [occ("sch-dedup", "2026-12-01", "PROCESSED", true)],
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    // Dec 1 excluded; Dec 8, 15, 22, 29 eligible (no ledger records → ungenerated).
    expect(result.upcomingObligations.length).toBe(4);
    expect(result.upcomingObligations.map((o) => o.dueDate)).toEqual([
      "2026-12-08",
      "2026-12-15",
      "2026-12-22",
      "2026-12-29",
    ]);
    expect(result.summary.projectedExpenses).toBe("400.00");
    expect(result.upcomingObligations.every((o) => o.dueDate !== "2026-12-01")).toBe(true);
  });

  it("fail-closes PROCESSED-without-transaction ledger anomaly", () => {
    // Occurrence marked PROCESSED but no linked transaction = data-integrity anomaly.
    // Must not be silently projected as an obligation.
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-anomaly",
        title: "Anomaly Bill",
        amount: "100.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "WEEKLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        occurrences: [occ("sch-anomaly", "2026-12-01", "PROCESSED", false)],
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    // Dec 1 excluded (anomaly, fail closed); Dec 8, 15, 22, 29 eligible.
    expect(result.upcomingObligations.length).toBe(4);
    expect(result.upcomingObligations.map((o) => o.dueDate)).toEqual([
      "2026-12-08",
      "2026-12-15",
      "2026-12-22",
      "2026-12-29",
    ]);
    expect(result.summary.projectedExpenses).toBe("400.00");
    expect(result.upcomingObligations.some((o) => o.dueDate === "2026-12-01")).toBe(false);
  });

  it("excludes SKIPPED and DELETED occurrences", () => {
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-skip",
        title: "Skip Bill",
        amount: "100.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "WEEKLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        occurrences: [
          occ("sch-skip", "2026-12-01", "SKIPPED", false),
          occ("sch-skip", "2026-12-08", "DELETED", false),
        ],
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    // Dec 1 skipped, Dec 8 deleted → excluded. Dec 15, 22, 29 eligible.
    expect(result.upcomingObligations.map((o) => o.dueDate)).toEqual([
      "2026-12-15",
      "2026-12-22",
      "2026-12-29",
    ]);
    expect(result.summary.projectedExpenses).toBe("300.00");
  });

  it("classifies overdue, due-today, and upcoming obligations", () => {
    // Reference date Dec 15. Monthly Dec 1 unprocessed → OVERDUE. Dec 15 → DUE_TODAY. Jan 1 → UPCOMING.
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-overdue",
        title: "Rent",
        amount: "1200.00",
        type: "EXPENSE",
        category: "Housing",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        occurrences: [occ("sch-overdue", "2026-12-01", "PENDING", false)],
      }),
      schedule({
        id: "sch-today",
        title: "Sub",
        amount: "15.00",
        type: "EXPENSE",
        category: "Subscriptions",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-15T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-15T00:00:00.000Z"),
      }),
    ];

    const result = computeFinancialForecast(30, schedules, "2026-12-15");

    const byDate = new Map(result.upcomingObligations.map((o) => [o.dueDate, o.status]));
    expect(byDate.get("2026-12-01")).toBe("OVERDUE");
    expect(byDate.get("2026-12-15")).toBe("DUE_TODAY");
    expect(byDate.get("2027-01-01")).toBe("UPCOMING");

    // Horizon totals include due-today and future obligations, but exclude overdue items.
    expect(result.summary.projectedExpenses).toBe("1215.00"); // 15 + 1200
    // Overdue Dec 1 must NOT appear in the future-only timeline.
    expect(result.timeline.some((t) => t.date === "2026-12-01")).toBe(false);
    // Timeline starts at reference date Dec 15.
    expect(result.timeline[0].date).toBe("2026-12-15");
    expect(result.timeline.at(-1)?.date).toBe("2027-01-13");
  });

  it("does not insert overdue obligations into historical timeline slots", () => {
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-overdue-only",
        title: "Overdue Rent",
        amount: "1200.00",
        type: "EXPENSE",
        category: "Housing",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-01T00:00:00.000Z"),
        occurrences: [occ("sch-overdue-only", "2026-12-01", "PENDING", false)],
      }),
    ];

    const result = computeFinancialForecast(30, schedules, "2026-12-15");

    // All timeline dates are >= reference date.
    expect(result.timeline.every((t) => t.date >= "2026-12-15")).toBe(true);
    // Cumulative net starts at 0 on the first timeline date.
    expect(result.timeline[0].projectedCumulativeNetCashFlow).toBe("0.00");
    expect(result.summary.projectedExpenses).toBe("0.00");
    expect(result.upcomingObligations).toHaveLength(1);
    expect(result.upcomingObligations[0].status).toBe("OVERDUE");
  });

  it("fails closed instead of returning partial totals for an excessive stale backlog", () => {
    const oldAnchor = new Date("1980-01-01T00:00:00.000Z");
    expect(() => computeFinancialForecast(30, [
      schedule({
        id: "large-backlog",
        title: "Old weekly schedule",
        amount: "1.00",
        type: "EXPENSE",
        category: "Bills",
        frequency: "WEEKLY",
        interval: 1,
        startDate: oldAnchor,
        nextRunAt: oldAnchor,
      }),
    ], "2026-12-01")).toThrow("backlog exceeds the forecast limit");
  });

  it("aggregates multiple obligations on the same date", () => {
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-a",
        title: "Bill A",
        amount: "100.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-05T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-05T00:00:00.000Z"),
      }),
      schedule({
        id: "sch-b",
        title: "Bill B",
        amount: "200.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-05T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-05T00:00:00.000Z"),
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    expect(result.upcomingObligations.length).toBe(2);
    expect(result.upcomingObligations.every((o) => o.dueDate === "2026-12-05")).toBe(true);
    const timelineEntry = result.timeline.find((t) => t.date === "2026-12-05");
    expect(timelineEntry).toBeDefined();
    expect(timelineEntry!.projectedExpenses).toBe("300.00");
    expect(result.summary.projectedExpenses).toBe("300.00");
  });

  it("preserves monthly anchor: Jan 31 clamps to Feb 28", () => {
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-monthend",
        title: "Month-end Bill",
        amount: "100.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-01-31T00:00:00.000Z"),
        nextRunAt: new Date("2026-01-31T00:00:00.000Z"),
      }),
    ];

    // Range Jan 31 - Mar 1 (30 days inclusive).
    const result = computeFinancialForecast(30, schedules, "2026-01-31");

    expect(result.upcomingObligations.map((o) => o.dueDate)).toEqual([
      "2026-01-31",
      "2026-02-28",
    ]);
    expect(result.summary.projectedExpenses).toBe("200.00");
  });

  it("handles February 29 yearly anchor in non-leap target year", () => {
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-leap",
        title: "Leap Bill",
        amount: "100.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "YEARLY",
        interval: 1,
        startDate: new Date("2024-02-29T00:00:00.000Z"),
        nextRunAt: new Date("2026-02-28T00:00:00.000Z"),
      }),
    ];

    const result = computeFinancialForecast(30, schedules, "2026-02-01");

    expect(result.upcomingObligations.map((o) => o.dueDate)).toEqual(["2026-02-28"]);
    expect(result.upcomingObligations[0].status).toBe("UPCOMING");
    expect(result.summary.projectedExpenses).toBe("100.00");
  });

  it("uses Decimal precision without float drift", () => {
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-dec-a",
        title: "Income A",
        amount: "0.10",
        type: "INCOME",
        category: "Misc",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-05T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-05T00:00:00.000Z"),
      }),
      schedule({
        id: "sch-dec-b",
        title: "Income B",
        amount: "0.20",
        type: "INCOME",
        category: "Misc",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-05T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-05T00:00:00.000Z"),
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    expect(result.summary.projectedIncome).toBe("0.30");
    expect(result.summary.projectedNetCashFlow).toBe("0.30");
  });

  it("projects dates already processed by the generation service when the pointer is stale", () => {
    // Budget exhaustion can leave nextRunAt at a processed date. The ledger reconciliation
    // skips processed dates and continues to the next unprocessed occurrence.
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-stale",
        title: "Weekly Bill",
        amount: "50.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "WEEKLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        occurrences: [
          occ("sch-stale", "2026-12-01", "PROCESSED", true), // processed, has transaction → exclude
          occ("sch-stale", "2026-12-08", "PROCESSED", true), // processed, has transaction → exclude
        ],
      }),
    ];

    const result = computeFinancialForecast(30, schedules, "2026-12-15");

    // Dec 1 and Dec 8 excluded (already generated). Dec 15, 22, 29, Jan 5, Jan 12 eligible
    // (range Dec 15 - Jan 13).
    // Dec 15 == reference → DUE_TODAY. Dec 22, 29, Jan 5, Jan 12 → UPCOMING.
    expect(result.upcomingObligations.map((o) => o.dueDate)).toEqual([
      "2026-12-15",
      "2026-12-22",
      "2026-12-29",
      "2027-01-05",
      "2027-01-12",
    ]);
    const byDate = new Map(result.upcomingObligations.map((o) => [o.dueDate, o.status]));
    expect(byDate.get("2026-12-15")).toBe("DUE_TODAY");
    expect(byDate.get("2026-12-22")).toBe("UPCOMING");
    expect(result.summary.projectedExpenses).toBe("250.00");
  });

  it("does not double-count a processed occurrence as both actual and projected", () => {
    // An occurrence with a linked transaction must appear zero times in the projection.
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-nodup",
        title: "Rent",
        amount: "1200.00",
        type: "EXPENSE",
        category: "Housing",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        occurrences: [occ("sch-nodup", "2026-12-01", "PROCESSED", true)],
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    expect(result.upcomingObligations.length).toBe(0);
    expect(result.summary.projectedExpenses).toBe("0.00");
  });

  it("excludes PENDING occurrence with hasTransaction=true", () => {
    // A PENDING occurrence that already has a linked transaction should be excluded.
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-pending-tx",
        title: "Weekly Bill",
        amount: "100.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "WEEKLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        occurrences: [occ("sch-pending-tx", "2026-12-01", "PENDING", true)],
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    // Dec 1 excluded (has transaction); Dec 8, 15, 22, 29 eligible.
    expect(result.upcomingObligations.length).toBe(4);
    expect(result.upcomingObligations.map((o) => o.dueDate)).toEqual([
      "2026-12-08",
      "2026-12-15",
      "2026-12-22",
      "2026-12-29",
    ]);
    expect(result.summary.projectedExpenses).toBe("400.00");
    expect(result.upcomingObligations.some((o) => o.dueDate === "2026-12-01")).toBe(false);
  });

  it("aggregates multiple schedules producing obligations on the same date", () => {
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-a",
        title: "Bill A",
        amount: "100.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-05T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-05T00:00:00.000Z"),
      }),
      schedule({
        id: "sch-b",
        title: "Bill B",
        amount: "200.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-05T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-05T00:00:00.000Z"),
      }),
      schedule({
        id: "sch-c",
        title: "Income C",
        amount: "500.00",
        type: "INCOME",
        category: "Salary",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-05T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-05T00:00:00.000Z"),
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    expect(result.upcomingObligations.length).toBe(3);
    expect(result.upcomingObligations.every((o) => o.dueDate === "2026-12-05")).toBe(true);
    const timelineEntry = result.timeline.find((t) => t.date === "2026-12-05");
    expect(timelineEntry).toBeDefined();
    expect(timelineEntry!.projectedIncome).toBe("500.00");
    expect(timelineEntry!.projectedExpenses).toBe("300.00");
    expect(result.summary.projectedIncome).toBe("500.00");
    expect(result.summary.projectedExpenses).toBe("300.00");
    expect(result.summary.projectedNetCashFlow).toBe("200.00");
  });

  it("respects schedule endDate before next eligible occurrence", () => {
    // Schedule ends before the next occurrence after nextRunAt.
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-early-end",
        title: "Short Loan",
        amount: "200.00",
        type: "EXPENSE",
        category: "Debt",
        frequency: "WEEKLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-15T00:00:00.000Z"),
        endDate: new Date("2026-12-10T00:00:00.000Z"),
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    // No occurrences should be projected because endDate (Dec 10) is before nextRunAt (Dec 15).
    expect(result.upcomingObligations.length).toBe(0);
    expect(result.summary.projectedExpenses).toBe("0.00");
  });

  it("handles stale pointer with interval greater than one", () => {
    // Biweekly interval=2, anchor Dec 1, nextRunAt Dec 15 (stale).
    // Occurrences: Dec 1, Dec 29 (28 days later), Jan 26...
    // Dec 15 falls between Dec 1 and Dec 29, so first eligible is Dec 29.
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-biweekly-stale",
        title: "Biweekly Bill",
        amount: "100.00",
        type: "EXPENSE",
        category: "Utilities",
        frequency: "BIWEEKLY",
        interval: 2,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-15T00:00:00.000Z"),
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    // Dec 29 is the first eligible (on/after nextRunAt). Jan 26 is outside 30-day range.
    expect(result.upcomingObligations.map((o) => o.dueDate)).toEqual(["2026-12-29"]);
    expect(result.summary.projectedExpenses).toBe("100.00");
  });

  it("does not duplicate projection of an occurrence already in ledger", () => {
    // Same occurrence date appears in ledger and would be generated - must appear once.
    const schedules: ForecastScheduleInput[] = [
      schedule({
        id: "sch-nodup2",
        title: "Rent",
        amount: "1200.00",
        type: "EXPENSE",
        category: "Housing",
        frequency: "MONTHLY",
        interval: 1,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        nextRunAt: new Date("2026-12-01T00:00:00.000Z"),
        occurrences: [occ("sch-nodup2", "2026-12-01", "PENDING", false)],
      }),
    ];

    const result = computeFinancialForecast(30, schedules, referenceDate);

    // Dec 1 appears once in ledger as PENDING (no transaction) -> projected once.
    // Next occurrence Jan 1 is outside 30-day range (Dec 1-30).
    expect(result.upcomingObligations.length).toBe(1);
    expect(result.upcomingObligations.map((o) => o.dueDate)).toEqual(["2026-12-01"]);
    expect(result.summary.projectedExpenses).toBe("1200.00");
  });
});
