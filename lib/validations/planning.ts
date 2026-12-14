import { z } from "zod";
import type { ForecastRange } from "@/types/planning";

export const forecastRangeSchema = z.number()
  .int("Forecast range must be a whole number.")
  .refine(
    (val): val is ForecastRange => val === 30 || val === 60 || val === 90,
    { message: "Forecast range must be 30, 60, or 90 days." },
  );

export const forecastQuerySchema = z.object({
  range: forecastRangeSchema,
}).strict();

export type ForecastRangeInput = z.infer<typeof forecastRangeSchema>;
export type ForecastQueryInput = z.infer<typeof forecastQuerySchema>;
