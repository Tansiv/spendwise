
import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import Link from "next/link";
import { Wallet, ArrowLeft } from "lucide-react";

export default function SignUpPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 sm:p-6 relative overflow-hidden">
      {/* Background ambient lighting */}
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md space-y-6 relative z-10">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-2xl font-bold tracking-tight text-white hover:opacity-90 transition-opacity"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Wallet className="w-5 h-5 text-slate-950 stroke-[2.5]" />
            </div>
            <span>Spend<span className="text-emerald-400">Wise</span></span>
          </Link>
          <p className="text-sm text-slate-400">
            Create your account to start managing your finances intelligently.
          </p>
        </div>

        {/* Clerk Sign Up Component */}
        <div className="flex justify-center">
          <Suspense
            fallback={
              <div className="w-full h-80 rounded-2xl bg-slate-900/60 border border-slate-800 animate-pulse flex items-center justify-center text-slate-400">
                Loading Get Started...
              </div>
            }
          >
            <SignUp
              appearance={{
                elements: {
                  rootBox: "w-full flex justify-center",
                  card: "bg-slate-900/90 border border-slate-800 shadow-2xl rounded-2xl p-6 backdrop-blur-xl w-full",
                  headerTitle: "text-xl font-bold text-white",
                  headerSubtitle: "text-slate-400 text-sm",
                  socialButtonsBlockButton:
                    "bg-slate-800/80 border-slate-700 hover:bg-slate-700/80 text-white rounded-xl transition-all",
                  socialButtonsBlockButtonText: "text-white font-medium text-sm",
                  formButtonPrimary:
                    "bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold shadow-lg shadow-emerald-500/20 rounded-xl py-2.5 transition-all",
                  formFieldLabel:
                    "text-slate-300 font-medium text-xs uppercase tracking-wider",
                  formFieldInput:
                    "bg-slate-950/80 border-slate-800 text-white rounded-xl focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all",
                  footerActionLink:
                    "text-emerald-400 hover:text-emerald-300 font-medium",
                  footerActionText: "text-slate-400",
                  identityPreviewText: "text-slate-200",
                  identityPreviewEditButton: "text-emerald-400 hover:text-emerald-300",
                  dividerLine: "bg-slate-800",
                  dividerText: "text-slate-500 text-xs font-mono uppercase",
                },
              }}
            />
          </Suspense>
        </div>

        {/* Back Link */}
        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-emerald-400 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to SpendWise Home
          </Link>
        </div>
      </div>
    </div>
  );
}
