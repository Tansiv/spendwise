
import { UserButton } from "@clerk/nextjs";
import { getOrCreateUser } from "@/lib/auth";
import TransactionManager from "./components/transaction-manager";

export default async function DashboardContent() {
  const user = await getOrCreateUser();

  return (
    <main className="min-h-screen bg-gray-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">
              Welcome to SpendWise
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Manage and understand your personal finances.
            </p>
          </div>

          <UserButton />
        </header>

        <section className="mt-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-lg font-semibold text-gray-900">
            Account Information
          </h2>

          <p className="mt-2 text-sm text-gray-600">
            Your SpendWise database account is connected.
          </p>

          <p className="mt-1 text-sm text-gray-500">
            Preferred currency: {user.currency}
          </p>
        </section>

        <section className="mt-8">
          <TransactionManager currency={user.currency} />
        </section>
      </div>
    </main>
  );
}
