"use client";

import { getFinancialForecast } from "@/app/actions/planning";
import type { FinancialPlanningData } from "@/types/planning";
import { useState, useEffect, useRef, useCallback } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import ForecastSummary from "./forecast-summary";
import ForecastRangeSelector from "./forecast-range-selector";
import ForecastTimelineChart from "./forecast-timeline-chart";
import UpcomingObligationsList from "./upcoming-obligations-list";

function PlanningLoading() {
  return (
    <div className="space-y-6" role="status" aria-live="polite">
      <div className="flex justify-between items-center">
        <div className="h-8 w-48 rounded-xl bg-[var(--border-subtle)] animate-pulse" />
        <div className="h-10 w-64 rounded-xl bg-[var(--border-subtle)] animate-pulse" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 space-y-3"
          >
            <div className="h-4 w-24 rounded-lg bg-[var(--border-subtle)] animate-pulse" />
            <div className="h-8 w-36 rounded-lg bg-[var(--border-subtle)] animate-pulse" />
            <div className="h-3 w-28 rounded-lg bg-[var(--border-subtle)] animate-pulse" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading financial forecast...</span>
    </div>
  );
}

function PlanningError({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div
      className="rounded-2xl border border-[#D46743]/30 bg-[#D46743]/10 p-6 text-center space-y-4"
      role="alert"
    >
      <div className="flex items-center justify-center gap-2 text-[#D46743]">
        <AlertCircle className="w-5 h-5" />
        <h3 className="font-bold text-base">Failed to load forecast</h3>
      </div>
      <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
        {error || "An unexpected error occurred while fetching your forecast data."}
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

function PlanningEmpty({
  range,
  onRangeChange,
}: {
  range: 30 | 60 | 90;
  onRangeChange: (range: 30 | 60 | 90) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">Financial Planning</h2>
          <p className="text-sm text-[var(--text-secondary)]">Schedule-based projections, not an account balance.</p>
        </div>
        <ForecastRangeSelector range={range} onRangeChange={onRangeChange} />
      </div>
      <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6 text-center">
        <p className="text-[var(--text-secondary)]">No projected activity for the next {range} days.</p>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">No income or expenses are projected within this forecast range.</p>
      </div>
    </div>
  );
}

export default function PlanningDashboard({ currency = "USD" }: { currency?: string }) {
  const [range, setRange] = useState<30 | 60 | 90>(30);
  const [data, setData] = useState<FinancialPlanningData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Monotonic request identity: a newer request always invalidates an older one,
  // so out-of-order responses cannot clobber a newer result.
  const requestIdRef = useRef(0);
  // Cancellation session for the in-flight request. Invalidated by effect cleanup
  // (unmount or range change) so pending work can never update state after its
  // effect has been torn down. Each effect run gets its own session, which keeps
  // this correct across React Strict Mode's setup/cleanup/setup cycle. This is a
  // per-session cancellation flag, not a mounted/isMounted ref.
  const activeRequestRef = useRef<{ requestId: number; cancelled: boolean } | null>(null);

  const loadForecast = useCallback(async (requestedRange: 30 | 60 | 90 = range) => {
    const requestId = ++requestIdRef.current;
    const session = { requestId, cancelled: false };
    activeRequestRef.current = session;

    setIsLoading(true);
    setError(null);

    try {
      const res = await getFinancialForecast({ range: requestedRange });

      // Guard 1: this session was torn down (unmount or range change).
      // Guard 2: a newer request has since taken over (out-of-order responses).
      if (session.cancelled || requestId !== requestIdRef.current) {
        return;
      }

      if (res.success) {
        if (res.data.range !== requestedRange) {
          setError("The forecast response did not match the selected range. Please try again.");
          setData(null);
          return;
        }
        setData(res.data);
      } else {
        setError(res.error ?? "Unable to load forecast.");
        setData(null);
      }
    } catch (err) {
      if (session.cancelled || requestId !== requestIdRef.current) {
        return;
      }
      setError(err instanceof Error ? err.message : "Unexpected error loading forecast.");
      setData(null);
    } finally {
      if (!session.cancelled && requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [range]);

  useEffect(() => {
    void (async () => {
      await loadForecast();
    })();

    // Tear down the in-flight request when this effect is cleaned up (unmount or
    // range change). Pending work from this session must not update state.
    return () => {
      const session = activeRequestRef.current;
      if (session) {
        session.cancelled = true;
      }
    };
  }, [loadForecast]);

  const handleRetry = () => {
    loadForecast();
  };

  const handleRangeChange = (newRange: 30 | 60 | 90) => {
    setRange(newRange);
  };

  const isEmptyForecast =
    data !== null &&
    data.summary.projectedIncome === "0.00" &&
    data.summary.projectedExpenses === "0.00" &&
    data.upcomingObligations.length === 0;

  if (isLoading) {
    return <PlanningLoading />;
  }

  if (error) {
    return <PlanningError error={error} onRetry={handleRetry} />;
  }

  if (isEmptyForecast) {
    return <PlanningEmpty range={range} onRangeChange={handleRangeChange} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 id="planning-heading" className="text-xl font-bold text-[var(--text-primary)]">Financial Planning</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Projected recurring cash flow for the next {data!.range} days.
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            These are schedule-based projections, not recorded transactions or an account balance.
          </p>
        </div>
        <ForecastRangeSelector range={range} onRangeChange={handleRangeChange} />
      </div>
      <ForecastSummary data={data!} currency={currency} />
      <ForecastTimelineChart data={data!} currency={currency} />
      <UpcomingObligationsList obligations={data!.upcomingObligations} currency={currency} />
    </div>
  );
}
