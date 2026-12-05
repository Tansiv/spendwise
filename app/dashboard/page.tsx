
import { Suspense } from "react";
import DashboardContent from "./dashboard-content";

function DashboardLoading() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl animate-pulse space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800/80 pb-6">
          <div className="space-y-2">
            <div className="h-8 w-64 rounded-xl bg-slate-800/80" />
            <div className="h-4 w-48 rounded-lg bg-slate-800/60" />
          </div>
          <div className="h-10 w-10 rounded-full bg-slate-800/80" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="h-28 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4" />
          <div className="h-28 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4" />
          <div className="h-28 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-96 rounded-2xl border border-slate-800/80 bg-slate-900/60" />
          <div className="lg:col-span-2 h-96 rounded-2xl border border-slate-800/80 bg-slate-900/60" />
        </div>
      </div>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
