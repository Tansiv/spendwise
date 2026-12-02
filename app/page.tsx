
import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <div className="text-center">
        <h1 className="text-5xl font-bold tracking-tight">
          SpendWise
        </h1>

        <p className="mt-4 text-gray-500">
          Understand your spending. Make smarter financial decisions.
        </p>
      </div>

      <div className="flex gap-4">
        <Link
          href="/sign-in"
          className="rounded-lg border px-6 py-3 font-medium hover:bg-gray-100"
        >
          Sign In
        </Link>

        <Link
          href="/sign-up"
          className="rounded-lg bg-black px-6 py-3 font-medium text-white hover:bg-gray-800"
        >
          Get Started
        </Link>
      </div>
    </main>
  );
}
