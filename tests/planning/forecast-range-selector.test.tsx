// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ForecastRangeSelector from "@/app/dashboard/components/planning/forecast-range-selector";

describe("ForecastRangeSelector", () => {
  it.each([30, 60, 90] as const)("exposes only supported ranges and selects %i days", (range) => {
    render(<ForecastRangeSelector range={range} onRangeChange={vi.fn()} />);
    const group = screen.getByLabelText("Forecast range");
    const buttons = Array.from(group.querySelectorAll("button"));
    expect(buttons.map((button) => button.textContent)).toEqual(["30 Days", "60 Days", "90 Days"]);
    expect(buttons.map((button) => button.getAttribute("aria-pressed"))).toEqual(
      [30, 60, 90].map((value) => String(value === range)),
    );
  });

  it("supports keyboard focus and activation with the numeric range callback", async () => {
    const user = userEvent.setup();
    const onRangeChange = vi.fn();
    render(<ForecastRangeSelector range={30} onRangeChange={onRangeChange} />);
    await user.tab();
    expect(screen.getByRole("button", { name: "30 Days" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "60 Days" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onRangeChange).toHaveBeenCalledWith(60);
  });
});
