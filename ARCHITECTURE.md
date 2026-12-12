# ARCHITECTURE

## 5. Architecture

```
Browser (mobile-first Next.js pages, React Server Components + small client components)
   │  server actions / route handlers (Zod-validated)
   ▼
Next.js on Vercel (Node runtime for AI + DB routes)
   ├─ lib/session      anonymous workspace cookie → workspace_id
   ├─ lib/privacy      masking before store/LLM
   ├─ lib/cover        cover-window maths (pure, tested)
   ├─ lib/ai           provider-agnostic LLM client (Groq), prompts, tools, orchestrator, extraction
   ├─ lib/db           Drizzle schema + queries (Neon serverless driver)
   ├─ lib/events       anonymous event logging (no free text)
   └─ lib/ratelimit    Postgres-backed fixed-window limiter
   │
   ├──► Neon Postgres (pooled URL at runtime; unpooled URL for migrations)
   └──► Groq API (gpt-oss-120b; fallback gpt-oss-20b)
Vercel Cron → /api/cron/cleanup (daily)
```

- **Rendering:** Server Components by default. Client components only for forms, the copy button, the confidence card and the agent's loading state.
- **Mutations:** Server Actions for form posts; Route Handlers for `/api/agent`, `/api/extract` and `/api/cron/*`.
- **Runtime:** Node.js, not Edge, for routes using the DB and the LLM. Set `maxDuration = 60` on the agent route.
- **No client-side secrets.** All LLM and DB calls are server-side.

## 6. Repository structure and conventions

```
/app
  page.tsx                     landing
  about/page.tsx  privacy/page.tsx
  app/layout.tsx               app shell, bottom nav (Cover, Home, Help, Cases, Settings)
  app/page.tsx                 Your cover
  app/log/page.tsx             log a service (form + paste tab)
  app/services/[id]/edit/page.tsx
  app/home/page.tsx  app/home/[applianceId]/page.tsx  app/home/[applianceId]/show/page.tsx
  app/help/page.tsx  app/cases/page.tsx  app/cases/[id]/page.tsx
  app/settings/page.tsx
  admin/page.tsx
  api/agent/route.ts  api/extract/route.ts  api/feedback/route.ts  api/cron/cleanup/route.ts  api/health/route.ts
/components  ui/ (Button, Card, Badge, Field, Select, Textarea, Toggle, Sheet, Toast, EmptyState, Skeleton)  feature components
/lib  session/ privacy/ cover/ ai/{client.ts,prompts/,tools/,orchestrator.ts,extract.ts} db/{schema.ts,index.ts,queries/} events/ ratelimit/ validation/
/db  migrations/ (drizzle-kit output)  seed/{policy_facts.json,checklists.json,seed.ts}
/evals  scenarios.json  run.ts  results.md
/tests  unit/  e2e/
drizzle.config.ts  vercel.json  .env.example  README.md
```

**Conventions:**

- TypeScript strict; no `any`.
- Zod schemas in `lib/validation`, shared by client and server.
- Server-only modules start with `import "server-only"`.
- One query module per table.
- Errors: typed result objects, with user-facing messages in plain English.
- Every user-visible string lives in one `lib/copy.ts`, for consistent tone.
- Conventional commits.

## 7. Data model (Drizzle, Postgres)

All ids are UUIDs (`gen_random_uuid()`); all timestamps are `timestamptz` defaulting to `now()`. Every user table has `workspace_id` with `ON DELETE CASCADE`.

| Table          | Columns                                                                                                                                                                                                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `workspaces`   | id, token_hash (unique), recovery_hash (nullable), created_at, last_seen_at                                                                                                                                                                                                                                                           |
| `appliances`   | id, workspace_id, label (≤40), category, created_at                                                                                                                                                                                                                                                                                   |
| `services`     | id, workspace_id, appliance_id (nullable FK), category, service_date (date), work_done (≤500, masked), parts (≤200, masked), amount_paid (numeric, nullable), warranty_days (int, nullable), pro_first_name (≤30, nullable), source ('form' \| 'paste'), is_sample (bool), created_at, updated_at                                     |
| `home_notes`   | id, workspace_id, appliance_id, body (≤300, masked), created_at                                                                                                                                                                                                                                                                       |
| `cases`        | id, workspace_id, service_id (nullable), issue_text (≤1000, masked), urgent (bool), issue_type, cover_status, cover_days_left (int, nullable), next_steps (jsonb), case_summary (text), sources (jsonb), tools_called (text[]), model (text), latency_ms (int), resolved ('yes' \| 'partly' \| 'no' \| null), resolved_at, created_at |
| `feedback`     | id, workspace_id, case_id, right_next_step (bool), reason (enum, nullable), created_at                                                                                                                                                                                                                                                |
| `events`       | id, workspace_id (nullable), name (enum: workspace_created, service_logged, paste_extracted, cover_viewed, home_show_opened, case_created, case_resolved, confidence_before, confidence_after, recovery_used, data_deleted), props (jsonb with ONLY enums, numbers or booleans, validated by Zod; never free text), created_at        |
| `policy_facts` | id, key (unique), fact, applies_to (text[]), source_url, checked_on (date), caveat, active (bool)                                                                                                                                                                                                                                     |
| `checklists`   | id, category, items (text[]), reviewed (bool)                                                                                                                                                                                                                                                                                         |
| `rate_limits`  | key (hashed ip + route), window_start, count (PK key + window_start)                                                                                                                                                                                                                                                                  |
| `eval_runs`    | id, created_at, model, totals (jsonb), passed (bool)                                                                                                                                                                                                                                                                                  |

**Indexes:** services(workspace_id, service_date desc), cases(workspace_id, created_at desc), events(name, created_at).

### Seed data

**`policy_facts`:** exactly these four, each with `checked_on` 2026-12-12 and caveat "Varies by service and city. Check what your booking shows." Add nothing else.

1. `ac_repair_warranty`: AC repair pages advertise "up to 30 days warranty on repairs". https://www.urbancompany.com/ar/hyderabad-ac-repair · applies_to ['ac']
2. `ro_parts_warranty`: water purifier pages say replaced parts are covered for up to 1 year from the day of service. https://www.urbancompany.com/ar/delhi-ncr-ro-repair-sector-28-gurgaon · applies_to ['water_purifier','appliance']
3. `same_professional`: the FAQ says customers can request the same professional for future services if satisfied. https://www.urbancompany.com/ar/hyderabad-ac-repair · applies_to ['all']
4. `support_hours`: support agents are listed as available 8 a.m. to 10 p.m. daily. https://www.urbancompany.com/ar/kolkata-ac-service-repair-dum-dum · applies_to ['all']

**`checklists`:** 3–5 generic, safe first-week checks per category, written by you and marked `reviewed=false`. The author reviews them before launch.

- They must be generic observations, e.g. "Check the AC cools the room within 15–20 minutes" or "Check for water dripping indoors".
- No product, brand or service suggestions.

## 8. Session model

- `lib/session/getWorkspace()` reads the cookie, hashes the token, and loads the workspace. If none is found, it returns null.
- `ensureWorkspace()` creates one on the first `/app` visit.
- Every query filters by `workspace_id`. Write a test that a workspace can't read another's service, case or note by id.
- **CSRF:** SameSite=Lax cookie plus an Origin header check on all mutating route handlers.
- `last_seen_at` is updated at most once per hour.

## 10. API surface

All inputs and outputs are Zod-validated. Responses are `{ ok: true, data } | { ok: false, error: { code, message } }`.

**Server actions:**

- `createService`, `updateService`, `deleteService`
- `createAppliance`, `addHomeNote`, `deleteHomeNote`
- `resolveCase`
- `saveConfidence`
- `createRecoveryCode`, `restoreWithCode`
- `deleteAllData`

**Route handlers:**

| Route                   | Input                                | Output / behaviour                                                                     | Rate limit    |
| ----------------------- | ------------------------------------ | -------------------------------------------------------------------------------------- | ------------- |
| `POST /api/extract`     | `{ text }`                           | draft service fields                                                                   | 10 per 10 min |
| `POST /api/agent`       | `{ serviceId?, text, urgent }`       | SSE stream of `{type:'tool', name}` events, then the final case object; saves the case | 10 per 10 min |
| `POST /api/feedback`    | `{ caseId, rightNextStep, reason? }` | stores feedback                                                                        | —             |
| `GET /api/cron/cleanup` | `Authorization: Bearer CRON_SECRET`  | deletes inactive workspaces and old rate-limit rows                                    | —             |
| `GET /api/health`       | —                                    | DB ping + build sha                                                                    | —             |

Rate limits are per IP hash plus workspace. A limit hit returns a friendly 429 message.

## 11. AI layer

- **Client:** `lib/ai/client.ts` wraps an OpenAI-compatible API (Groq base URL), with the model from env.
  - Default `openai/gpt-oss-120b`; on a 429 or 5xx, retry once with `openai/gpt-oss-20b`.
  - Timeout 25 s.
  - Temperature 0.2.
  - Responses in JSON mode where supported, always validated with Zod. Invalid output → one repair retry → a graceful error.
- **Masking:** `lib/privacy/mask.ts` runs before every LLM call and every DB write of free text. Unit-test it heavily.
- **Tools** (function calling; the orchestrator executes them server-side):
  - `classify_issue({ text })` → issue_type ∈ {cancellation_or_no_show, incomplete_or_poor_work, fault_came_back, damage, charge_or_price_question, other}, plus confidence. This is an LLM sub-call with a small schema.
  - `check_cover({ service_id })` → deterministic, from `lib/cover`: inside / outside / unknown, plus days left.
  - `get_service_history({ appliance_id | service_id })` → past services, parts and the pro's first name for that appliance, from the DB.
  - `lookup_public_policy({ category, issue_type })` → rows from `policy_facts` only; returns "none found" if nothing matches.
  - `build_case_summary({ ... })` → a factual, polite summary ≤120 words. What was booked, when, what went wrong, timeline, and what the customer is asking for (e.g. a revisit under warranty, or the same professional). No threats, no legal language.
  - `plan_for_today({ issue_type })` → only if urgent is true: generic safety steps from a fixed, reviewed list in code (switch off the appliance, close the water valve, keep the area dry). No providers.
- **Orchestrator** (`lib/ai/orchestrator.ts`):
  - System prompt from `lib/ai/prompts/agent.md`. It states the hard rules, the no-nudge rule, and that policy facts may only come from `lookup_public_policy` output.
  - The model chooses tools, with at most 6 tool calls per request.
  - The final answer must match `CaseOutputSchema`.
  - **Post-checks in code:** if a sentence names a service or category not in the user's text or records, drop it and log `nudge_blocked`; any URL not in `policy_facts` is removed; any phone number is removed.
  - Log `tools_called`, model and latency on the case row.
- **Extraction** (`lib/ai/extract.ts`): masked pasted text → `DraftServiceSchema`. Fields it can't find stay empty; it never guesses warranty days.
- **Prompts** live as `.md` files under `lib/ai/prompts/`, versioned with a `PROMPT_VERSION` constant that is stored on each case.

## AI layer on the free tier (replaces the multi-turn tool loop above)
```
masked text ─► budget.ts ─► Planner (gpt-oss-20b, in<=900, out<=200, JSON)
                              │ { issue_type, confidence, tools[], refuse, refuse_reason }
                              ▼
                 Tools in code (0 tokens) + guardrail overrides
                 check_cover · get_service_history · lookup_public_policy · plan_for_today
                              │ tools_planned / tools_called / tool_override logged
                              ▼
                 budget.ts ─► Writer (gpt-oss-120b, in<=1800, out<=450, JSON)
                              │ { next_steps[3-5], same_pro_step?, case_summary<=120w }
                              ▼
                 post-checks (no-nudge, URLs, phones) ─► case saved
Fallback ladder per call: primary ─► other gpt-oss model (429/5xx) ─► rules mode
Rules mode: lib/ai/rules/keywords.ts + templates.ts, case.mode = 'rules'
```
- Guardrails: force `check_cover` when a service is linked; drop `plan_for_today` unless urgent; force `lookup_public_policy` for `fault_came_back` and `damage`.
- Always `reasoning_effort: "low"` and a `max_completion_tokens` cap. Read `retry-after` and `x-ratelimit-*` headers.
- `lib/ai/limits.ts` holds the limits (env-overridable). `lib/ai/budget.ts` skips a model at 85% of TPM or 90% of TPD, records real `usage`.
- Extraction: regex first (dates, warranty days, amount, category); LLM (20b, in<=700, out<=150) only for empty fields and text of 40+ chars.
- Cache: `llm_cache` (7-day TTL) keyed by sha256(model + prompt version + masked input); sample flow precomputed at seed time.
- `LLM_MODE`: `live`, `mock` (fixtures; used by CI), `off` (rules only).

### Added tables
| Table | Columns |
|---|---|
| `llm_usage` | id, model, minute_bucket, day_bucket (IST date), tokens_in, tokens_out, requests, mode; unique (model, minute_bucket) |
| `llm_cache` | key (pk), value jsonb, created_at |

`cases` also gains `tools_planned text[]`, `tool_overrides text[]` and `mode ('llm' | 'rules')`, needed to log what the planner chose, where code overrode it, and which path produced the case.
