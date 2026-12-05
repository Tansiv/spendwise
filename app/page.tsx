
import Link from "next/link";
import { Wallet, TrendingUp, ArrowRight, Sparkles, TrendingDown } from "lucide-react";
import { ThemeToggle } from "./components/theme-provider";

export default function HomePage() {
  const currentYear = 2026;


  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col transition-colors duration-200">
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-[#FFEAD3]/40 dark:bg-[#D46743]/10 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -right-40 w-96 h-96 bg-[#BFE7EA]/40 dark:bg-[#BFE7EA]/10 rounded-full blur-3xl" />
      </div>

      <header className="sticky top-0 z-50 border-b border-[var(--border-color)] bg-[var(--glass-bg)] backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#D46743] flex items-center justify-center shadow-lg shadow-[#D46743]/20">
              <Wallet className="w-6 h-6 text-white stroke-[2.5]" />
            </div>
            <span className="text-xl font-extrabold tracking-tight">Spend<span className="text-[#D46743]">Wise</span></span>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <Link href="/sign-in" className="px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition">Sign In</Link>
            <Link href="/sign-up" className="inline-flex items-center gap-2 rounded-xl bg-[#D46743] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#B85332] shadow-lg shadow-[#D46743]/25 transition transform hover:-translate-y-0.5">
              Get Started <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </Link>
          </div>
        </div>
      </header>


      <main className="relative z-10 flex-1 max-w-7xl mx-auto px-4 py-16 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-[#D46743] text-xs font-bold uppercase tracking-wider mb-8 shadow-sm">
          <Sparkles className="w-3.5 h-3.5" /> Modern Financial Intelligence
        </div>
        <h1 className="text-4xl sm:text-6xl font-extrabold text-[var(--text-primary)] max-w-4xl leading-tight tracking-tight">
          Master your money with <span className="text-[#D46743]">precision & elegance.</span>
        </h1>
        <p className="mt-6 text-lg text-[var(--text-secondary)] max-w-2xl leading-relaxed">
          Track expenses, monitor income streams, and build powerful financial habits with a lightning-fast, beautifully crafted workspace.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row gap-4">
          <Link href="/sign-up" className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#D46743] px-8 py-4 text-base font-bold text-white hover:bg-[#B85332] shadow-xl shadow-[#D46743]/25 transition transform hover:-translate-y-0.5">
            Get Started Free <ArrowRight className="w-5 h-5 stroke-[2.5]" />
          </Link>
          <Link href="/sign-in" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] px-8 py-4 text-base font-semibold text-[var(--text-primary)] hover:bg-[var(--border-subtle)] transition">
            Sign In to Account
          </Link>
        </div>

        <div className="mt-16 w-full max-w-4xl rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-6 backdrop-blur-xl shadow-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
            <div className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] p-5 shadow-sm">
              <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs font-semibold uppercase"><span>Total Balance</span><Wallet className="w-4 h-4 text-[#D46743]" /></div>
              <p className="mt-2 text-2xl font-extrabold text-[var(--text-primary)] tabular-nums">$12,450.80</p>
              <span className="mt-1 inline-block text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 px-2.5 py-0.5 rounded-full">+14.2% this month</span>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] p-5 shadow-sm">
              <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs font-semibold uppercase"><span>Monthly Income</span><TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400" /></div>
              <p className="mt-2 text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">+$6,200.00</p>
              <span className="mt-1 inline-block text-xs text-[var(--text-secondary)]">2 verified streams</span>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] p-5 shadow-sm">
              <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs font-semibold uppercase"><span>Total Expenses</span><TrendingDown className="w-4 h-4 text-[#D46743]" /></div>
              <p className="mt-2 text-2xl font-extrabold text-[#D46743] tabular-nums">-$2,180.40</p>
              <span className="mt-1 inline-block text-xs text-[var(--text-secondary)]">On track with budget</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-[var(--border-color)] py-8 text-center text-xs text-[var(--text-secondary)] bg-[var(--bg-secondary)]">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="font-semibold text-[var(--text-primary)]">SpendWise &copy; {currentYear} &mdash; Personal Finance Intelligence</span>
          <div className="flex gap-6">
            <Link href="/sign-in" className="hover:text-[#D46743] transition">Sign In</Link>
            <Link href="/sign-up" className="hover:text-[#D46743] transition">Get Started</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

