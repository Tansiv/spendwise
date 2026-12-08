import { describe, expect, it } from "vitest";
import {
  createRecurringScheduleSchema,
  updateRecurringScheduleSchema,
  updateRecurringStatusSchema,
  generateOccurrencesSchema,
} from "../../lib/validations/recurring";

describe("Create recurring schedule validation", () => {
  const validSchedule = {
    title: "Monthly Rent",
    amount: "1200.00",
    type: "EXPENSE",
    category: "Housing",
    frequency: "MONTHLY",
    interval: 1,
    startDate: "2026-06-01",
    endDate: "2027-06-01",
  };

  it("accepts valid recurring schedule data", () => {
    expect(createRecurringScheduleSchema.safeParse(validSchedule).success).toBe(true);
  });

  it("rejects missing or empty title", () => {
    expect(
      createRecurringScheduleSchema.safeParse({ ...validSchedule, title: "" }).success
    ).toBe(false);
  });

  it("rejects zero or negative amounts", () => {
    expect(
      createRecurringScheduleSchema.safeParse({ ...validSchedule, amount: "0" }).success
    ).toBe(false);
    expect(
      createRecurringScheduleSchema.safeParse({ ...validSchedule, amount: "-50.00" }).success
    ).toBe(false);
  });

  it("rejects invalid frequency", () => {
    expect(
      createRecurringScheduleSchema.safeParse({ ...validSchedule, frequency: "DAILY" }).success
    ).toBe(false);
  });

  it("rejects invalid status / type", () => {
    expect(
      createRecurringScheduleSchema.safeParse({ ...validSchedule, type: "TRANSFER" }).success
    ).toBe(false);
  });

  it("rejects invalid interval (< 1 or > 365)", () => {
    expect(
      createRecurringScheduleSchema.safeParse({ ...validSchedule, interval: 0 }).success
    ).toBe(false);
    expect(
      createRecurringScheduleSchema.safeParse({ ...validSchedule, interval: 400 }).success
    ).toBe(false);
  });

  it("rejects end date before start date", () => {
    expect(
      createRecurringScheduleSchema.safeParse({
        ...validSchedule,
        startDate: "2026-06-01",
        endDate: "2026-05-01",
      }).success
    ).toBe(false);
  });

  it("trims whitespace from title and category", () => {
    const result = createRecurringScheduleSchema.safeParse({
      ...validSchedule,
      title: "  Gym Membership  ",
      category: " Health ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Gym Membership");
      expect(result.data.category).toBe("Health");
    }
  });
});

describe("Update recurring schedule validation", () => {
  it("accepts valid partial update", () => {
    expect(
      updateRecurringScheduleSchema.safeParse({
        id: "schedule_1",
        title: "Updated Rent",
      }).success
    ).toBe(true);
  });

  it("rejects update with no modifiable fields", () => {
    expect(
      updateRecurringScheduleSchema.safeParse({
        id: "schedule_1",
      }).success
    ).toBe(false);
  });
});

describe("Update status and generation validation", () => {
  it("validates status change input", () => {
    expect(
      updateRecurringStatusSchema.safeParse({
        id: "schedule_1",
        status: "PAUSED",
      }).success
    ).toBe(true);

    expect(
      updateRecurringStatusSchema.safeParse({
        id: "schedule_1",
        status: "UNKNOWN",
      }).success
    ).toBe(false);
  });

  it("validates generation parameters", () => {
    expect(generateOccurrencesSchema.safeParse({}).success).toBe(true);
    expect(generateOccurrencesSchema.safeParse({ targetDate: "2026-06-01" }).success).toBe(true);
  });
});
