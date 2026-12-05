
import { UserButton } from "@clerk/nextjs";
import { getOrCreateUser } from "@/lib/auth";
import TransactionManager from "./components/transaction-manager";
import { Wallet, Sparkles, ShieldCheck, DollarSign } from "lucide-react";

export default async function DashboardContent() {
  const user = await getOrCreateUser();

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800/80 pb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Wallet className="w-6 h-6 text-slate-950 stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  SpendWise Dashboard
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
                  <Sparkles className="w-3 h-3" /> Live
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-400">
                Manage your income, track expenses, and monitor financial health.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto bg-slate-900 border border-slate-800 p-2 rounded-2xl shadow-lg">
            <UserButton
              appearance={{
                elements: {
                  avatarBox: "w-9 h-9 rounded-xl border border-emerald-500/30",
                },
              }}
            />
          </div>
        </header>

        {/* Account Info Bar */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-xl relative overflow-hidden group hover:border-emerald-500/40 transition-all">
            <div className="absolute top-0 right-0 p-4 text-emerald-500/10 group-hover:text-emerald-500/20 transition-colors">
              <ShieldCheck className="w-16 h-16" />
            </div>
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Account Status</span>
            <p className="mt-2 text-lg font-bold text-white flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              Connected Securely
            </p>
            <p className="mt-1 text-xs text-slate-500 font-mono">Clerk ID synced with DB</p>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-xl relative overflow-hidden group hover:border-emerald-500/40 transition-all">
            <div className="absolute top-0 right-0 p-4 text-teal-500/10 group-hover:text-teal-500/20 transition-colors">
              <DollarSign className="w-16 h-16" />
            </div>
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Default Currency</span>
            <p className="mt-2 text-2xl font-bold text-emerald-400 tracking-tight">
              {user.currency}
            </p>
            <p className="mt-1 text-xs text-slate-500">Multi-currency standard support</p>
          </div>

          <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 backdrop-blur-xl relative overflow-hidden group hover:border-emerald-500/40 transition-all">
            <div className="absolute top-0 right-0 p-4 text-indigo-500/10 group-hover:text-indigo-500/20 transition-colors">
              <Wallet className="w-16 h-16" />
            </div>
            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Workspace Mode</span>
            <p className="mt-2 text-lg font-bold text-white">
              Personal Finance Hub
            </p>
            <p className="mt-1 text-xs text-slate-500">Real-time ledger & transaction logging</p>
          </div>
        </section>

        {/* Transaction Manager Section */}
        <section className="mt-6">
          <TransactionManager currency={user.currency} />
        </section>
      </div>
    </main>
  );
}
