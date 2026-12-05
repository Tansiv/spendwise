# SpendWise — Personal Finance & Expense Intelligence

SpendWise is a modern, production-grade financial management web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Zod**, **Prisma ORM**, and **Clerk Authentication**.

## UI / UX Design System

SpendWise features a custom, high-contrast, editorial design system crafted for modern fintech applications.

### 🎨 4-Color Semantic Brand System (60-30-10 Rule & WCAG AA Contrast)
- **Primary Background (60%)**: `#FFFDFB` (Light Mode) / `#12151A` (Dark Mode Obsidian)
- **Warm & Cool Surfaces (30%)**:
  - **Soft Peach (`#FFEAD3`)**: Hero cards, overview summaries, and featured balances.
  - **Soft Aqua (`#BFE7EA`)**: Data badges, category pills, subtle dividers, and positive income indicators (`#0E626B` / `#BFE7EA`).
- **Bold Accents & CTAs (10%)**:
  - **Terracotta (`#D46743`)**: Primary CTA buttons ("New Transaction", "Save"), key indicators, and active states with `#FFFFFF` high-contrast bold text (hover: `#B85332`).
  - **Warm Amber (`#E89B5B`)**: Highlighted metadata, secondary indicators, chart accents, and hover rings.
- **High-Contrast Typography**: Deep ink charcoal `#181D23` for primary text in light mode, `#F8FAFC` in dark mode. Pair with `font-weight: 700-800`, tight tracking (`-0.02em`), and `tabular-nums` on all financial & currency columns for aligned numerical reading.

### 🌓 System-Aware Light / Dark Theme Toggle
- Persistent theme switching (**Light / Dark / System preference**) integrated into the primary navbar.
- Early client inline script detection prevents Flash-Of-Unstyled-Theme (FOUT) on page refresh.
- User choices automatically persist in `localStorage`.

### ✨ Micro-Interactions & Polish
- `200ms cubic-bezier` smooth transitions across theme switches and interactive elements.
- Tactile hover elevation (`translateY(-1px)` + elevation shadow) on primary `#D46743` CTAs and cards.
- Backdrop glassmorphism (`backdrop-filter: blur(12px)`) on sticky headers and focus rings (`#D46743` / `#E89B5B`).

## Features

- **Secure Authentication**: Clerk User Management and server session protection.
- **Transaction Ledger**: Create, view, search, filter by category/type, edit, and delete income/expense items.
- **Strict Validation**: Zod-powered schema validation at form boundaries and server actions.
- **Financial Intelligence**: Dynamic total balance, monthly income, and expense summary calculations.

## Tech Stack

- **Framework**: Next.js App Router (v16) & React 19
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4 & Lucide Icons
- **Auth**: Clerk Next.js
- **Database & ORM**: PostgreSQL & Prisma ORM
- **Testing**: Vitest

## Getting Started

First, run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the dashboard.

## Running Tests

To run the full unit & action test suite:

```bash
npm test
```

## Build & Linting

```bash
npm run lint
npm run build
```


