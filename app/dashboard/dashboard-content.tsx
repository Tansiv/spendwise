
import { UserButton } from "@clerk/nextjs";
import { getOrCreateUser } from "@/lib/auth";
import TransactionManager from "./components/transaction-manager";
import AnalyticsDashboard from "./components/analytics/analytics-dashboard";
import { Wallet, Sparkles, ShieldCheck, DollarSign } from "lucide-react";
import { ThemeToggle } from "../components/theme-provider";

export default async function DashboardContent() {
  const user = await getOrCreateUser();

  return (
    <main className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] p-4 sm:p-6 lg:p-8 transition-colors duration-200">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--border-color)] pb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#D46743] flex items-center justify-center shadow-lg shadow-[#D46743]/20">
              <Wallet className="w-6 h-6 text-white stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
                  SpendWise Dashboard
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#BFE7EA]/20 text-[#0E626B] dark:text-[#BFE7EA] border border-[#BFE7EA]/30 text-xs font-bold">
                  <Sparkles className="w-3 h-3" /> Live
                </span>
              </div>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Manage your income, track expenses, and monitor financial health with precision.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 self-end sm:self-auto">
            <ThemeToggle />
            <div className="flex items-center gap-3 bg-[var(--bg-secondary)] border border-[var(--border-color)] p-2 rounded-2xl shadow-sm">
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: "w-9 h-9 rounded-xl border border-[#D46743]/30",
                  },
                }}
              />
            </div>
          </div>
        </header>

        {/* Account Info Bar */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 backdrop-blur-xl relative overflow-hidden group hover:border-[#D46743]/40 transition-all shadow-sm">
            <div className="absolute top-0 right-0 p-4 text-[#D46743]/10 group-hover:text-[#D46743]/25 transition-colors">
              <ShieldCheck className="w-16 h-16" />
            </div>
            <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Account Status</span>
            <p className="mt-2 text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D46743] animate-pulse" />
              Connected Securely
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)] font-mono">Clerk ID synced with DB</p>
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 backdrop-blur-xl relative overflow-hidden group hover:border-[#BFE7EA]/50 transition-all shadow-sm">
            <div className="absolute top-0 right-0 p-4 text-[#0E626B]/10 dark:text-[#BFE7EA]/10 group-hover:text-[#BFE7EA]/25 transition-colors">
              <DollarSign className="w-16 h-16" />
            </div>
            <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Default Currency</span>
            <p className="mt-2 text-2xl font-extrabold text-[#0E626B] dark:text-[#BFE7EA] tracking-tight tabular-nums">
              {user.currency}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">Multi-currency standard support</p>
          </div>

          <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 backdrop-blur-xl relative overflow-hidden group hover:border-[#E89B5B]/50 transition-all shadow-sm">
            <div className="absolute top-0 right-0 p-4 text-[#E89B5B]/10 group-hover:text-[#E89B5B]/25 transition-colors">
              <Wallet className="w-16 h-16" />
            </div>
            <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Workspace Mode</span>
            <p className="mt-2 text-lg font-bold text-[var(--text-primary)]">
              Personal Finance Hub
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">Real-time ledger & transaction logging</p>
          </div>
        </section>

        {/* Financial Analytics Overview */}
        <section className="mt-8">
          <AnalyticsDashboard initialCurrency={user.currency} />
        </section>

        {/* Transaction Manager Section */}
        <section className="mt-8">
          <TransactionManager currency={user.currency} />
        </section>
      </div>
    </main>
  );
}

