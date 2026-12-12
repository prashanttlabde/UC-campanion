import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { EVENT_NAMES, FEEDBACK_REASONS } from "@/lib/validation/enums";

const id = () =>
  uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`);
const ts = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();
const workspaceRef = () =>
  uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" });

export const eventNameEnum = pgEnum("event_name", EVENT_NAMES);
export const feedbackReasonEnum = pgEnum("feedback_reason", FEEDBACK_REASONS);
export const resolvedEnum = pgEnum("resolved_outcome", ["yes", "partly", "no"]);
export const sourceEnum = pgEnum("service_source", ["form", "paste"]);

export const workspaces = pgTable("workspaces", {
  id: id(),
  tokenHash: text("token_hash").notNull().unique(),
  recoveryHash: text("recovery_hash"),
  createdAt: ts("created_at"),
  lastSeenAt: ts("last_seen_at"),
});

export const appliances = pgTable("appliances", {
  id: id(),
  workspaceId: workspaceRef(),
  label: varchar("label", { length: 40 }).notNull(),
  category: text("category").notNull(),
  createdAt: ts("created_at"),
});

export const services = pgTable(
  "services",
  {
    id: id(),
    workspaceId: workspaceRef(),
    applianceId: uuid("appliance_id").references(() => appliances.id, { onDelete: "set null" }),
    category: text("category").notNull(),
    serviceDate: date("service_date").notNull(),
    workDone: varchar("work_done", { length: 500 }).notNull(),
    parts: varchar("parts", { length: 200 }),
    amountPaid: numeric("amount_paid"),
    warrantyDays: integer("warranty_days"),
    proFirstName: varchar("pro_first_name", { length: 30 }),
    source: sourceEnum("source").notNull().default("form"),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: ts("created_at"),
    updatedAt: ts("updated_at"),
  },
  (t) => [index("services_ws_date_idx").on(t.workspaceId, t.serviceDate.desc())],
);

export const homeNotes = pgTable("home_notes", {
  id: id(),
  workspaceId: workspaceRef(),
  applianceId: uuid("appliance_id")
    .notNull()
    .references(() => appliances.id, { onDelete: "cascade" }),
  body: varchar("body", { length: 300 }).notNull(),
  createdAt: ts("created_at"),
});

export const cases = pgTable(
  "cases",
  {
    id: id(),
    workspaceId: workspaceRef(),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    issueText: varchar("issue_text", { length: 1000 }).notNull(),
    urgent: boolean("urgent").notNull().default(false),
    issueType: text("issue_type").notNull(),
    coverStatus: text("cover_status").notNull(),
    coverDaysLeft: integer("cover_days_left"),
    nextSteps: jsonb("next_steps").notNull(),
    caseSummary: text("case_summary").notNull(),
    sources: jsonb("sources").notNull(),
    toolsPlanned: text("tools_planned")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    toolOverrides: text("tool_overrides")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    mode: text("mode").notNull().default("llm"), // llm | rules
    toolsCalled: text("tools_called")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    model: text("model").notNull(),
    promptVersion: text("prompt_version").notNull().default("v1"),
    latencyMs: integer("latency_ms").notNull(),
    resolved: resolvedEnum("resolved"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: ts("created_at"),
  },
  (t) => [index("cases_ws_created_idx").on(t.workspaceId, t.createdAt.desc())],
);

export const feedback = pgTable("feedback", {
  id: id(),
  workspaceId: workspaceRef(),
  caseId: uuid("case_id")
    .notNull()
    .references(() => cases.id, { onDelete: "cascade" }),
  rightNextStep: boolean("right_next_step").notNull(),
  reason: feedbackReasonEnum("reason"),
  createdAt: ts("created_at"),
});

export const events = pgTable(
  "events",
  {
    id: id(),
    // Nullable and NOT cascading: events are anonymous aggregates. Deleting a workspace
    // detaches (nulls) its events rather than keeping an identifying link.
    workspaceId: uuid("workspace_id").references(() => workspaces.id, { onDelete: "set null" }),
    name: eventNameEnum("name").notNull(),
    props: jsonb("props")
      .notNull()
      .default(sql`'{}'::jsonb`),
    createdAt: ts("created_at"),
  },
  (t) => [index("events_name_created_idx").on(t.name, t.createdAt)],
);

export const policyFacts = pgTable("policy_facts", {
  id: id(),
  key: text("key").notNull().unique(),
  fact: text("fact").notNull(),
  appliesTo: text("applies_to").array().notNull(),
  sourceUrl: text("source_url").notNull(),
  checkedOn: date("checked_on").notNull(),
  caveat: text("caveat").notNull(),
  active: boolean("active").notNull().default(true),
});

export const checklists = pgTable("checklists", {
  id: id(),
  category: text("category").notNull().unique(),
  items: text("items").array().notNull(),
  reviewed: boolean("reviewed").notNull().default(false),
});

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] })],
);

export const evalRuns = pgTable("eval_runs", {
  id: id(),
  createdAt: ts("created_at"),
  model: text("model").notNull(),
  totals: jsonb("totals").notNull(),
  passed: boolean("passed").notNull(),
});

export const llmUsage = pgTable(
  "llm_usage",
  {
    id: id(),
    model: text("model").notNull(),
    minuteBucket: timestamp("minute_bucket", { withTimezone: true }).notNull(),
    dayBucket: date("day_bucket").notNull(), // IST day
    tokensIn: integer("tokens_in").notNull().default(0),
    tokensOut: integer("tokens_out").notNull().default(0),
    // prompt estimate + max_completion_tokens: what Groq counts against TPM when the request starts
    tokensReserved: integer("tokens_reserved").notNull().default(0),
    requests: integer("requests").notNull().default(0),
    mode: text("mode").notNull().default("live"),
  },
  (t) => [uniqueIndex("llm_usage_model_minute_uq").on(t.model, t.minuteBucket)],
);

export const llmCache = pgTable("llm_cache", {
  key: text("key").primaryKey(), // sha256(model + prompt version + masked input)
  value: jsonb("value").notNull(),
  createdAt: ts("created_at"),
});
