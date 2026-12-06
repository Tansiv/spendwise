import { AlertCircle, RefreshCw } from "lucide-react";

type AnalyticsErrorProps = {
  error: string;
  onRetry: () => void;
};

export default function AnalyticsError({ error, onRetry }: AnalyticsErrorProps) {
  return (
    <div
      className="rounded-2xl border border-[#D46743]/30 bg-[#D46743]/10 p-6 text-center space-y-4"
      role="alert"
    >
      <div className="flex items-center justify-center gap-2 text-[#D46743]">
        <AlertCircle className="w-5 h-5" />
        <h3 className="font-bold text-base">Failed to load analytics</h3>
      </div>
      <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
        {error || "An unexpected error occurred while fetching your analytics data."}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-xl bg-[#D46743] hover:bg-[#B85332] text-white px-4 py-2 text-sm font-semibold transition shadow-sm cursor-pointer"
      >
        <RefreshCw className="w-4 h-4" />
        Try again
      </button>
    </div>
  );
}
