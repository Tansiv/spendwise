# SpendWise

SpendWise is a personal finance application for tracking income and expenses, reviewing historical trends, managing category budgets, and planning around recurring activity. Forecasts are projections based on recurring schedules; the app does not model verified account balances.

## Product capabilities

- Clerk sign in and sign up, with a local user record keyed to the authenticated Clerk user.
- Transaction creation, editing, deletion, search, filtering, and pagination.
- Income and expense analytics with category and monthly views.
- Monthly and yearly category budgets with spending and utilization summaries.
- Weekly, biweekly, monthly, and yearly recurring schedules, including pause, resume, cancellation, due generation, and occurrence history.
- Read-only 30, 60, and 90 day forecasts with a timeline and upcoming obligations.
- Light, dark, and system theme selection.

## Architecture

```text
Next.js App Router
  Server Components ── authenticated dashboard and route composition
  Client Components ── forms, filters, charts, and interactive dashboard tabs
  Server Actions ───── validation, auth resolution, user-scoped reads and writes
Application/domain logic
  lib/recurrence ───── date rules, occurrence generation, idempotent processing
  lib/forecasting ──── deterministic Decimal-based projection calculations
  lib/validations ──── Zod input contracts
Prisma ─────────────── PostgreSQL schema, constraints, and migrations
Clerk ──────────────── identity and session management
```

The authenticated local user is resolved server-side by `getOrCreateUser()`. Server Actions do not accept a browser-provided owner ID. Monetary amounts are stored as PostgreSQL `Decimal` and serialized as decimal strings. Occurrences are date-only records with a unique schedule/date constraint; generated transactions link to their occurrence. Forecasts do not write transactions or schedules.

## Technology

- Next.js 16 App Router, React 19, TypeScript
- Tailwind CSS 4, Recharts, Lucide React
- Clerk, Prisma 6, PostgreSQL
- Zod, Vitest, Testing Library

## Local development

Requirements: Node.js supported by the installed Next.js version, npm, a PostgreSQL database, and a Clerk development application.

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env` and set the local database URL and Clerk development keys.
3. Apply the checked-in migrations with `npx prisma migrate deploy`.
4. Generate Prisma Client with `npx prisma generate`.
5. Start Next.js using `npm run dev` and open `http://localhost:3000`.

The sign-in and sign-up pages use Clerk's hosted components. Configure the Clerk application redirect URLs to `/dashboard` after sign-in and `/` after sign-out as appropriate for your environment.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Prisma. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key; safe for browser use. |
| `CLERK_SECRET_KEY` | Yes | Clerk server key; keep private and out of source control. |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Optional | Sign-in route; defaults to `/sign-in` in the app. |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Optional | Sign-up route; defaults to `/sign-up` in the app. |

Never put production credentials in Git. `.env.example` contains placeholders only.

## Database changes

Migrations are forward-only and live under `prisma/migrations`. For a local database, run `npx prisma migrate deploy`; do not reset a database containing user data. Review schema and migration changes before deployment. The recurring occurrence table enforces one occurrence per schedule and date, and transactions have an optional unique occurrence reference.

## Quality checks

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
git diff --check
```

Vitest covers validation, recurrence calculations and generation behavior, Server Action contracts, budget and analytics actions, forecasting, and Planning dashboard lifecycle states. The action tests use mocks; they do not prove real PostgreSQL locking or concurrent transaction behavior. Use an isolated PostgreSQL database to verify migration and concurrency guarantees before production rollout.

## Deployment notes

Deploy the Next.js application to a compatible Node hosting platform and PostgreSQL to a managed provider. Configure the environment variables in the hosting provider, configure Clerk production URLs/domains, and apply committed migrations with `prisma migrate deploy` as a controlled release step. Verify database connectivity and Clerk callbacks in the target environment. No deployment, production database, external monitoring integration, or live credentials are included or claimed here.

## Known limitations

- There is no verified opening balance or bank account balance model. Forecast net cash flow is not an available-funds estimate.
- Recurring generation is request-driven. There is no worker or cron deployment configured.
- Forecasting uses active recurring schedules and occurrence history; it does not infer variable future spending from past transactions.
- The repository has no browser end-to-end suite or production PostgreSQL integration suite yet.
- No product specification authorizes AI analysis, so no AI provider is connected.
- Currency is a per-user display preference; transactions do not support currency conversion or mixed-currency accounting.

## Screenshots and evaluation metrics

Screenshots and performance, coverage, latency, or usage metrics are intentionally omitted until they have been captured or measured from a running, configured environment.
