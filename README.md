# Service Cover Companion

Independent fellowship case study. Not affiliated with Urban Company.

A mobile-first web app that helps a customer keep their own record of home-service bookings: what was done, who did it, how long the warranty runs, and what to say if the same problem comes back. It is shown as a "My Cover" tab inside a fictional host app ("HomeServe (concept)").

It does not book services, contact anyone, scrape any site or recommend anything the customer did not raise. It works only from what the customer types and four public policy facts seeded in the database.

| Cover | Help result | Case |
| --- | --- | --- |
| ![Cover](docs/screenshots/cover-sample.png) | ![Help result](docs/screenshots/help-result.png) | ![Case](docs/screenshots/case.png) |

More: `docs/screenshots/` (log paste tab, notes, show view, help loading, settings).

## Stack
Next.js 16 (App Router), React 19, TypeScript strict, Tailwind 4, Zod, Drizzle on Neon Postgres, Groq free tier for the AI (rules mode always works).

## Run locally
```bash
export PATH=~/.local/bin:$PATH
pnpm install
cp .env.example .env.local     # fill in DATABASE_URL, DATABASE_URL_UNPOOLED, GROQ_API_KEY, ADMIN_TOKEN, CRON_SECRET, RECOVERY_PEPPER
pnpm db:migrate && pnpm db:seed
pnpm dev
```
`LLM_MODE=live|mock|off`. CI and e2e use `mock`; `off` runs rules mode only.

## Checks
`pnpm lint`, `pnpm typecheck`, `pnpm test` (unit + integration on a Neon test branch), `pnpm test:e2e` (Playwright, includes axe accessibility), `pnpm eval` (live Groq, at most once a day).

## Docs
`PRD.md`, `ARCHITECTURE.md`, `UI_SPEC.md`, `IMPLEMENTATION.md`, `evals/results.md`.

## Privacy and AI
No name, phone, email, address or booking ID is collected; numbers and emails are masked before storage and before any model call. Answers are AI-generated and can be wrong: check your booking.
