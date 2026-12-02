
import { Suspense } from "react";
import DashboardContent from "./dashboard-content";

function DashboardLoading() {
  return (
    <main className="min-h-screen p-8">
      <div className="animate-pulse">
        <div className="h-8 w-64 rounded bg-gray-200" />

        <div className="mt-8 rounded-xl border p-6">
          <div className="h-5 w-48 rounded bg-gray-200" />
          <div className="mt-4 h-4 w-64 rounded bg-gray-200" />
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
