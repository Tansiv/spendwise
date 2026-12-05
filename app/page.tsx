
import Link from "next/link";
import { Wallet, TrendingUp, ArrowRight, Sparkles, TrendingDown } from "lucide-react";

export default function HomePage() {
  const currentYear = 2026;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -right-40 w-96 h-96 bg-teal-500/15 rounded-full blur-3xl" />
      </div>

      <header className="relative z-10 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Wallet className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <span className="text-xl font-bold text-white">Spend<span className="text-emerald-400">Wise</span></span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/sign-in" className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white">Sign In</Link>
            <Link href="/sign-up" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:from-emerald-400 hover:to-teal-400 shadow-lg shadow-emerald-500/25">
              Get Started <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-7xl mx-auto px-4 py-16 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900 border border-emerald-500/30 text-emerald-400 text-xs font-semibold uppercase mb-8">
          <Sparkles className="w-3.5 h-3.5" /> Modern Financial Intelligence
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold text-white max-w-4xl leading-tight">
          Understand your money with <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-500 bg-clip-text text-transparent">precision & clarity.</span>
        </h1>
        <p className="mt-6 text-lg text-slate-400 max-w-2xl">
          Track expenses, monitor income streams, and build smarter financial habits with an intuitive workspace.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row gap-4">
          <Link href="/sign-up" className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-8 py-4 text-base font-bold text-slate-950 hover:from-emerald-400 hover:to-teal-400 shadow-xl shadow-emerald-500/20">
            Get Started Free <ArrowRight className="w-5 h-5 stroke-[2.5]" />
          </Link>
          <Link href="/sign-in" className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 border border-slate-700/80 px-8 py-4 text-base font-semibold text-slate-200 hover:bg-slate-800">
            Sign In to Account
          </Link>
        </div>

        <div className="mt-16 w-full max-w-4xl rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 backdrop-blur-xl shadow-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4">
              <div className="flex items-center justify-between text-slate-400 text-xs"><span>Total Balance</span><Wallet className="w-4 h-4 text-emerald-400" /></div>
              <p className="mt-2 text-2xl font-bold text-white">$12,450.80</p>
              <span className="mt-1 inline-block text-xs text-emerald-400">+14.2% this month</span>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4">
              <div className="flex items-center justify-between text-slate-400 text-xs"><span>Monthly Income</span><TrendingUp className="w-4 h-4 text-teal-400" /></div>
              <p className="mt-2 text-2xl font-bold text-emerald-400">+$6,200.00</p>
              <span className="mt-1 inline-block text-xs text-slate-400">2 streams</span>
            </div>
            <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-4">
              <div className="flex items-center justify-between text-slate-400 text-xs"><span>Total Expenses</span><TrendingDown className="w-4 h-4 text-rose-400" /></div>
              <p className="mt-2 text-2xl font-bold text-rose-400">-$2,180.40</p>
              <span className="mt-1 inline-block text-xs text-slate-400">On budget</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-slate-800/80 py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between">
          <span className="font-medium text-slate-300">SpendWise &copy; {currentYear}</span>
          <div className="flex gap-4">
            <Link href="/sign-in" className="hover:text-emerald-400">Sign In</Link>
            <Link href="/sign-up" className="hover:text-emerald-400">Get Started</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
