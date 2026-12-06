import type { AnalyticsRange } from "@/types/analytics";

type AnalyticsRangeSelectorProps = {
  value: AnalyticsRange;
  onChange: (range: AnalyticsRange) => void;
  disabled?: boolean;
};

const RANGES: { label: string; value: AnalyticsRange }[] = [
  { label: "Last 30 Days", value: "30d" },
  { label: "3 Months", value: "3m" },
  { label: "6 Months", value: "6m" },
  { label: "12 Months", value: "12m" },
];

export default function AnalyticsRangeSelector({
  value,
  onChange,
  disabled = false,
}: AnalyticsRangeSelectorProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Analytics date range selection"
      className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] shadow-sm"
    >
      {RANGES.map((range) => {
        const isSelected = value === range.value;
        return (
          <button
            key={range.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={() => onChange(range.value)}
            className={`rounded-xl px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
              isSelected
                ? "bg-[#D46743] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--border-subtle)]"
            }`}
          >
            {range.label}
          </button>
        );
      })}
    </div>
  );
}
