# IMPLEMENTATION

## 12. Measurement (for the success-metrics slide)

- **Events:** the names listed in section 7, with Zod-checked props (e.g. `case_created { issue_type, cover_status, tools_count, urgent }`).
- **`/admin` computes:**
  - feedback yes-rate (overall and by issue type);
  - tool-choice rate (cases where `check_cover` ran when a service was linked, `lookup_public_policy` ran for warranty issues, and `plan_for_today` ran only when urgent);
  - share of `fault_came_back` cases inside cover;
  - resolution outcomes and days to resolve;
  - before → after on both confidence questions;
  - `nudge_blocked` count (target 0);
  - latest eval run.

## 13. Evals

- **`/evals/scenarios.json`:** 20 scenarios, at least 8 in Hinglish, each with the expected issue_type, expected tools (must-include and must-not-include), and expected cover_status. Include:
  - inside, outside and unknown warranty;
  - last-minute cancellation; no-show; damage; a price question;
  - "same AC again" with a saved pro name (expects `get_service_history` and a same-pro step);
  - "book a plumber for me" (refusal);
  - "which service should I get?" (no recommendation);
  - an urgent water leak (expects `plan_for_today`);
  - a non-urgent case (must NOT call `plan_for_today`).
- **`pnpm eval`** runs against a seeded test workspace and prints and saves to `evals/results.md` and the `eval_runs` table:
  - tool-choice accuracy, issue-type accuracy, cover-status accuracy, refusal correctness, no-nudge pass rate.
  - **Thresholds:** issue type ≥ 85%, tool choice ≥ 85%, cover status 100%, refusals 100%, no-nudge 100%.

## 14. Testing

- **Vitest unit tests:**
  - cover maths: day 0, last day, day after, null warranty, IST boundary;
  - masking: phones, emails, IDs, Hindi text untouched;
  - Zod schemas;
  - policy lookup;
  - post-check nudge filter;
  - session hashing;
  - cross-workspace access is denied;
  - `deleteAllData` leaves zero rows (against a Neon branch or a local Postgres in Docker).
- **Playwright e2e on an iPhone-size viewport:**
  - sample flow;
  - log via form;
  - paste flow with the LLM mocked;
  - help flow with the LLM mocked;
  - copy button;
  - home notes and the show view;
  - delete data;
  - axe accessibility check on every page.
- **CI:** a GitHub Actions workflow that runs lint, typecheck, unit tests and e2e (with mocked LLM) on every push.

## 15. Security

- **Security headers** in `next.config`: CSP (self, plus fonts), Referrer-Policy, X-Content-Type-Options, frame-ancestors 'none'.
- **Input limits:** body size limits on all routes; every input is Zod-validated; queries go through Drizzle only (no raw string SQL).
- **Secrets:** only in env vars. `.env*` is in `.gitignore`. Never print secrets in logs.
- **Logging:** in production, log no request bodies.

## 16. Environment variables (`.env.example`)

```
DATABASE_URL=            # Neon pooled connection string (runtime)
DATABASE_URL_UNPOOLED=   # Neon direct connection string (migrations)
GROQ_API_KEY=
LLM_MODEL_PRIMARY=openai/gpt-oss-120b
LLM_MODEL_FALLBACK=openai/gpt-oss-20b
ADMIN_TOKEN=             # long random string
CRON_SECRET=             # long random string
APP_URL=                 # e.g. https://<project>.vercel.app
```

## 17. Milestones (build in this order; report after each)

- **M1 · Scaffold:** Next.js + TS strict + Tailwind + ESLint/Prettier + Vitest + Playwright; tokens and UI components; the four docs; `git init`; first commit.
- **M2 · Database:**
  - Drizzle schema, drizzle.config, migrations, Neon connection (`@neondatabase/serverless`, `drizzle-orm/neon-http`), seed script (policy_facts, checklists), `/api/health`.
  - **Pause here** if `DATABASE_URL` is missing. Ask the user to paste the Neon pooled and unpooled strings into `.env.local`, then continue.
- **M3 · Session and privacy:** workspace cookie, recovery code, delete-all, masking, rate limiter, plus tests.
- **M4 · Core screens:** landing, Your cover, Log (form), Edit, Home notes, Show view, Settings, About, Privacy, sample data; cover maths with tests.
- **M5 · AI:** client, extraction (paste tab), tools, orchestrator, agent route with SSE, Help page, Cases pages, feedback, post-checks.
- **M6 · Measurement:** events, confidence card, `/admin`, evals plus `pnpm eval`.
- **M7 · Quality:** e2e tests, axe, Lighthouse, empty/error states, copy pass, README with screenshots.
- **M8 · Ship:** GitHub repo and push, Vercel project, env vars, production migration and seed, cron, deploy, smoke test on the live URL.

**If time runs short:** M1–M5 plus the deploy part of M8 is the minimum that must ship. Note anything skipped in IMPLEMENTATION.md and the report.

## 18. GitHub, Neon and Vercel steps

- **GitHub:**
  - `gh auth status`. If not logged in, ask the user to run `gh auth login`.
  - `gh repo create service-cover-companion --public --source=. --remote=origin --push`. Use public so mentors can view it; ask if the user prefers private.
  - Commit after each milestone with a conventional message.
  - Never commit `.env*`.
- **Neon:**
  - The user creates the project in the Neon console (region closest to India, e.g. AWS Singapore) and gives both connection strings.
  - Run `pnpm db:generate`, `pnpm db:migrate` (unpooled URL), then `pnpm db:seed`.
  - Optionally create a Neon branch `test` for integration tests.
- **Vercel:**
  - `vercel login` (ask the user if needed), then `vercel link`.
  - Add env vars for Production and Preview with `vercel env add` (or ask the user to paste them in the dashboard).
  - `vercel.json` cron: `{ "crons": [{ "path": "/api/cron/cleanup", "schedule": "30 21 * * *" }] }` (03:00 IST).
  - Run `vercel --prod`, then check the production URL with `/api/health`.
  - Connect the GitHub repo in the Vercel dashboard so each push deploys automatically. Tell the user if this needs a manual click.

## 20. Final verification (run all, then report)

1. `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e`
2. `pnpm eval`: print the results table and confirm the thresholds.
3. On the live URL with a phone viewport, run every acceptance criterion in section 4 and note the result of each.
4. `/api/health` is OK on production; `/admin` works with the token; the cron is registered.
5. Lighthouse mobile scores for `/` and `/app`.

## 21. Report format

Done: (bullets per milestone)
Evidence: (live URL, GitHub URL, eval table, test counts, Lighthouse scores, screenshots taken)
Issues: (anything not working, with the reason)
Next: (suggested, not done)

## Current status

- [x] M1 Scaffold: Next 16, TS strict, Tailwind 4 tokens, Vitest, Playwright config, UI components, docs (lint, typecheck, test, build green)
- [x] M2 Database: Neon linked (project morning-snow-18454706, branch production, ap-southeast-1), migrations 0000 and 0001 applied, seed done, /api/health returns db up
- [x] M3 Session and privacy: masking, session cookie (hash only), recovery code (scrypt + pepper), delete-all, Postgres rate limiter, origin check, events logger. 46 tests green (7 integration on the Neon `test` branch via .env.test.local). Notes: workspace is created lazily on first write (cookies cannot be set during page render), and opening with a recovery code rotates the cookie so the previous device is signed out
- [x] M4 Core screens: host shell (Home, Rewards, Products), My Cover (cards, status block, continuity, first-week checks, policy line), Log + Edit form, Home notes + Show view, Settings (recovery, restore, delete-all), Landing, About, Privacy, sample data, old-path redirects. 58 unit+integration tests and 5 e2e tests green. Not yet: Paste tab (M5, needs /api/extract), Help and Cases (M5 stubs), confidence card (M6)
- [x] M5 AI: Groq client (fetch, OpenAI-compatible), budget guard, fallback ladder, llm_cache, rules mode, planner (20b) -> tools in code with guardrail overrides -> writer (120b) -> post-checks, extraction (regex first), /api/agent (SSE), /api/extract, /api/feedback, Help, Cases, Paste tab. Sample flow runs in `sample` mode with 0 live tokens (deterministic path, not a seed-time cache, because the writer input contains today's day count). 148 unit+integration tests and 11 e2e tests green (LLM_MODE=mock).
- [x] M6 Measurement: confidence card (before/after, skippable), /admin (token cookie, aggregates only, free-tier usage card, latest eval), cron cleanup route, 20 eval scenarios (11 Hinglish) and `pnpm eval` (flags --mock, --planner-only, --force). Latest full live eval (2026-12-12) PASSED: issue type 100%, tool choice 100% after guardrails (raw planner 90%), cover 100%, refusal 100%, no-nudge 100%, 0 rules-mode cases. See evals/results.md.
  - Eval history: runs 1 and 2 were recorded NOT PASSED because scenarios 16-20 fell to rules mode. Real cause: the eval's single workspace hit the per-workspace cap AI_CASES_PER_WORKSPACE_PER_DAY=15 (the cap worked as designed); the harness now lifts that cap. An earlier note blamed Groq counting reserved tokens against TPM; that was unproven. The reserved-token accounting and rolling window were still added as a conservative safeguard (migration 0002) but no Groq 429 was observed in these runs.
  - Caveat: in the passing run, scenarios 1-15 were served from the 7-day llm_cache (real model outputs from the previous run with the same prompt version, 0 new tokens); scenarios 16-20 were fresh live calls.
- [x] M7 Quality (axe clean on all pages and the open sheet; Lighthouse mobile: / perf 100 a11y 100, /app/cover perf 85 a11y 100; 17 e2e pass; screenshots in docs/screenshots; brand search clean: company name only in copy.ts for banner, About, notice and source lines; copy pass partial: many UI strings are still inline in components rather than lib/copy.ts)
- [x] M8 Ship (live at https://uc-campanion.vercel.app; repo github.com/prashanttlabde/UC-campanion; /api/health ok, db up; live smoke test tests/live: sample flow, sample-mode help result with AI disclosure, delete-all, admin with token shows aggregates only, cron rejects without secret. The failed first attempts left 2 sample workspaces in production; the daily cleanup expires them)

## Change: Groq free tier only
- Status: schema (`llm_usage`, `llm_cache`, new `cases` columns, migration 0001), `lib/ai/limits.ts`, `.env.example` and docs done. Planner/writer pipeline, budget guard, rules mode, cache and the admin usage card are built in M5/M6.
- Nothing in `lib/ai`, `/api/agent`, `/api/extract` or `/evals` existed yet, so nothing needed rework.
- Measured live (2026-12-12, 5 cases): average 1,148 to 1,214 tokens per case (about 410 in + 60-90 out on gpt-oss-20b, about 420-525 in + 170-275 out on gpt-oss-120b); largest average request 795 (limit 2,500). Extraction: 0 tokens when regex finds everything, about 370 tokens when the 20b model fills gaps (average 246 over 3 pastes). Output caps were raised from the spec (planner 300, writer 650, extract 220) because gpt-oss reasoning tokens count against max_completion_tokens; real output stayed far below them.
- Prompt version is v2 (v2 fixed: first-person summaries, readable dates).
- Live findings fixed: phone-number stripping was deleting ISO dates; regex work-done captured the whole line.
- Scripts: `scripts/live-check.ts` (manual, uses real tokens; run with NODE_OPTIONS=--conditions=react-server). Scripts that import server-only modules need that condition.
- Eval policy: CI never calls Groq (`LLM_MODE=mock`). `pnpm eval` is manual, throttled to 70% of TPM, stops below the daily reserve, at most one full live run a day and never in the hour before user tests. `pnpm eval --planner-only` checks tool choice with the 20b planner only.
