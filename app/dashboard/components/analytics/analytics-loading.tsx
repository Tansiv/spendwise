export default function AnalyticsLoading() {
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
      <span className="sr-only">Loading financial analytics...</span>
    </div>
  );
}
