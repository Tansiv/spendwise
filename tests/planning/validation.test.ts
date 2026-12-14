import { describe, it, expect } from "vitest";
import { forecastRangeSchema, forecastQuerySchema } from "@/lib/validations/planning";

describe("Planning Validation (Step 15.07.01)", () => {
  describe("forecastRangeSchema (bare-number validation)", () => {
    it("accepts valid range 30", () => {
      expect(forecastRangeSchema.safeParse(30).success).toBe(true);
    });

    it("accepts valid range 60", () => {
      expect(forecastRangeSchema.safeParse(60).success).toBe(true);
    });

    it("accepts valid range 90", () => {
      expect(forecastRangeSchema.safeParse(90).success).toBe(true);
    });

    it("rejects unsupported integers", () => {
      expect(forecastRangeSchema.safeParse(0).success).toBe(false);
      expect(forecastRangeSchema.safeParse(-30).success).toBe(false);
      expect(forecastRangeSchema.safeParse(45).success).toBe(false);
      expect(forecastRangeSchema.safeParse(365).success).toBe(false);
    });

    it("rejects negative and zero values", () => {
      expect(forecastRangeSchema.safeParse(-1).success).toBe(false);
      expect(forecastRangeSchema.safeParse(0).success).toBe(false);
    });

    it("rejects decimal values", () => {
      expect(forecastRangeSchema.safeParse(30.5).success).toBe(false);
    });

    it("rejects numeric strings without coercion", () => {
      expect(forecastRangeSchema.safeParse("30").success).toBe(false);
      expect(forecastRangeSchema.safeParse("60").success).toBe(false);
    });

    it("rejects null, undefined, booleans, arrays, and unrelated objects", () => {
      expect(forecastRangeSchema.safeParse(null).success).toBe(false);
      expect(forecastRangeSchema.safeParse(undefined).success).toBe(false);
      expect(forecastRangeSchema.safeParse(true).success).toBe(false);
      expect(forecastRangeSchema.safeParse(false).success).toBe(false);
      expect(forecastRangeSchema.safeParse([30]).success).toBe(false);
      expect(forecastRangeSchema.safeParse({ range: 30 }).success).toBe(false);
    });

    it("does not silently default an invalid or missing range", () => {
      const result = forecastRangeSchema.safeParse(45);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.length).toBeGreaterThan(0);
      }
    });

    it("preserves clear validation errors", () => {
      const result = forecastRangeSchema.safeParse(45);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain(
          "Forecast range must be 30, 60, or 90 days.",
        );
      }
    });
  });

  describe("forecastQuerySchema (strict object validation)", () => {
    it("accepts valid query { range: 30 }", () => {
      expect(forecastQuerySchema.safeParse({ range: 30 }).success).toBe(true);
    });

    it("accepts valid query { range: 60 }", () => {
      expect(forecastQuerySchema.safeParse({ range: 60 }).success).toBe(true);
    });

    it("accepts valid query { range: 90 }", () => {
      expect(forecastQuerySchema.safeParse({ range: 90 }).success).toBe(true);
    });

    it("rejects missing range", () => {
      expect(forecastQuerySchema.safeParse({}).success).toBe(false);
    });

    it("rejects invalid range values", () => {
      expect(forecastQuerySchema.safeParse({ range: 45 }).success).toBe(false);
      expect(forecastQuerySchema.safeParse({ range: 0 }).success).toBe(false);
    });

    it("rejects null and undefined query objects", () => {
      expect(forecastQuerySchema.safeParse(null).success).toBe(false);
      expect(forecastQuerySchema.safeParse(undefined).success).toBe(false);
    });

    it("rejects unexpected object properties", () => {
      expect(
        forecastQuerySchema.safeParse({ range: 30, extra: "hack" }).success
      ).toBe(false);
    });

    it("rejects arrays and booleans as query objects", () => {
      expect(forecastQuerySchema.safeParse([{ range: 30 }]).success).toBe(false);
      expect(forecastQuerySchema.safeParse(true).success).toBe(false);
    });
  });
});
