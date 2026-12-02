
import { UserButton } from "@clerk/nextjs";
import { getOrCreateUser } from "@/lib/auth";

export default async function DashboardContent() {
  // Runtime authentication and database access happen here.
  const user = await getOrCreateUser();

  return (
    <main className="min-h-screen p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Welcome to SpendWise
          </h1>

          <p className="mt-2 text-gray-500">
            Your personal finance dashboard is being built.
          </p>
        </div>

        <UserButton />
      </div>

      <section className="mt-8 rounded-xl border p-6">
        <h2 className="text-xl font-semibold">
          Account Information
        </h2>

        <p className="mt-3 text-gray-600">
          Your SpendWise database account is connected.
        </p>

        <p className="mt-2 text-sm text-gray-500">
          Preferred currency: {user.currency}
        </p>
      </section>
    </main>
  );
}
