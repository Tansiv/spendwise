"use client";

type RangeOption = { value: 30 | 60 | 90; label: string };

const RANGE_OPTIONS: RangeOption[] = [
  { value: 30, label: "30 Days" },
  { value: 60, label: "60 Days" },
  { value: 90, label: "90 Days" },
];

type ForecastRangeSelectorProps = {
  range: 30 | 60 | 90;
  onRangeChange: (range: 30 | 60 | 90) => void;
};

export default function ForecastRangeSelector({ range, onRangeChange }: ForecastRangeSelectorProps) {
  return (
    <div aria-label="Forecast range" className="flex items-center gap-2 border border-[var(--border-color)] rounded-xl bg-[var(--card-bg)] p-2">
      {RANGE_OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={range === option.value}
          onClick={() => onRangeChange(option.value)}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            range === option.value
              ? "bg-[#D46743] text-white"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
