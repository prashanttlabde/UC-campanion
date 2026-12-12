import "server-only";
import { maskText } from "@/lib/privacy/mask";
import { logEvent } from "@/lib/events";
import {
  CATEGORY_LABELS,
  type Category,
  type CoverStatus,
  type IssueType,
} from "@/lib/validation/enums";
import {
  PlannerOutputSchema,
  ToolNameSchema,
  WriterOutputSchema,
  type CaseResult,
  type ToolName,
} from "@/lib/validation/case";
import { insertCase, countLlmCasesToday } from "@/lib/db/queries/cases";
import { getServiceWithApplianceById } from "@/lib/db/queries/services";
import { listActivePolicyFacts } from "@/lib/db/queries/policyFacts";
import { toCaseResult } from "@/lib/cases";
import { applyPostChecks } from "./postchecks";
import { prompt, PROMPT_VERSION } from "./prompts";
import { limits } from "./limits";
import { llmMode, plannerModel, runLlm, writerModel } from "./llm";
import { classifyByRules, detectRefusal, SAME_PERSON, type RefuseReason } from "./rules/keywords";
import {
  refusalSteps,
  samePro as sameProTemplate,
  stepsFor,
  summaryFor,
  type TemplateCtx,
} from "./rules/templates";
import {
  checkCover,
  getServiceHistory,
  lookupPublicPolicy,
  planForToday,
  toSources,
} from "./tools";

import { SAMPLE_TEXT } from "./sample";
export { SAMPLE_TEXT };

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

export type StepName =
  | "classify_issue"
  | "check_cover"
  | "get_service_history"
  | "lookup_public_policy"
  | "plan_for_today"
  | "build_case_summary";

const TOOL_ORDER: ToolName[] = [
  "check_cover",
  "get_service_history",
  "lookup_public_policy",
  "plan_for_today",
];

type Plan = { issueType: IssueType; tools: ToolName[]; refuse: RefuseReason };

function rulesPlan(text: string, urgent: boolean, hasService: boolean): Plan {
  const issueType = classifyByRules(text);
  const tools: ToolName[] = [];
  if (hasService) tools.push("check_cover");
  if (hasService && (/again|phir|fir se|same|wahi/i.test(text) || issueType === "fault_came_back"))
    tools.push("get_service_history");
  if (["fault_came_back", "damage", "incomplete_or_poor_work"].includes(issueType))
    tools.push("lookup_public_policy");
  if (urgent) tools.push("plan_for_today");
  return { issueType, tools, refuse: detectRefusal(text) };
}

/** Code guardrails override the plan wherever the rules are certain. */
export function applyGuardrails(
  planned: ToolName[],
  ctx: { hasService: boolean; urgent: boolean; issueType: IssueType },
): { tools: ToolName[]; overrides: string[] } {
  const set = new Set<ToolName>(planned);
  const overrides: string[] = [];
  if (ctx.hasService && !set.has("check_cover")) {
    set.add("check_cover");
    overrides.push("force_check_cover");
  }
  if (!ctx.urgent && set.has("plan_for_today")) {
    set.delete("plan_for_today");
    overrides.push("drop_plan_for_today");
  }
  if (ctx.urgent && !set.has("plan_for_today")) {
    set.add("plan_for_today");
    overrides.push("force_plan_for_today");
  }
  if (
    (ctx.issueType === "fault_came_back" || ctx.issueType === "damage") &&
    !set.has("lookup_public_policy")
  ) {
    set.add("lookup_public_policy");
    overrides.push("force_lookup_public_policy");
  }
  return { tools: TOOL_ORDER.filter((t) => set.has(t)), overrides };
}

export type PlanResult = {
  plan: Plan;
  plannedRaw: ToolName[];
  model: string;
  mode: "llm" | "rules";
};

/** Step 1: planner (20b). Falls back to the keyword classifier when the model is unavailable. */
export async function planCase(input: {
  masked: string;
  urgent: boolean;
  service: Awaited<ReturnType<typeof getServiceWithApplianceById>>;
  useLlm: boolean;
}): Promise<PlanResult> {
  const { masked, urgent, service } = input;
  const fallback = (): PlanResult => {
    const plan = rulesPlan(masked, urgent, Boolean(service));
    return { plan, plannedRaw: plan.tools, model: "rules", mode: "rules" };
  };
  if (!input.useLlm) return fallback();
  const r = await runLlm({
    role: "planner",
    system: prompt("planner"),
    user: JSON.stringify({
      text: masked,
      urgent,
      service: service
        ? {
            category: service.category,
            date: service.serviceDate,
            has_warranty_days: service.warrantyDays !== null,
            has_pro_name: Boolean(service.proFirstName),
          }
        : null,
    }),
    maxOut: 200,
    schema: PlannerOutputSchema,
  });
  if (!r) return fallback();
  const plannedRaw = r.data.tools
    .map((t) => ToolNameSchema.safeParse(t))
    .flatMap((p) => (p.success ? [p.data] : []));
  const refuse: RefuseReason = r.data.refuse
    ? r.data.refuse_reason && r.data.refuse_reason !== "other"
      ? r.data.refuse_reason
      : "book_or_contact"
    : detectRefusal(masked); // certain refusals are enforced in code even if the model missed them
  return {
    plan: { issueType: r.data.issue_type, tools: plannedRaw, refuse },
    plannedRaw,
    model: r.model === "cache" ? plannerModel() : r.model,
    mode: "llm",
  };
}

export async function runCase(opts: {
  workspaceId: string;
  serviceId?: string | null;
  text: string;
  urgent: boolean;
  onStep?: (name: StepName) => void;
}): Promise<CaseResult> {
  const t0 = Date.now();
  const { workspaceId, urgent } = opts;
  const step = (n: StepName) => opts.onStep?.(n);
  const masked = maskText(opts.text).slice(0, 1000);

  const service = opts.serviceId
    ? await getServiceWithApplianceById(workspaceId, opts.serviceId)
    : null;
  const facts = await listActivePolicyFacts();
  const category = service?.category ?? null;
  const proName = service?.proFirstName ?? null;

  // ---- mode and planning -------------------------------------------------
  const sampleFlow = Boolean(service?.isSample) && normalize(masked) === normalize(SAMPLE_TEXT);
  let mode: "llm" | "rules" | "sample" = sampleFlow ? "sample" : "llm";
  const capped =
    mode === "llm" &&
    llmMode() === "live" &&
    (await countLlmCasesToday(workspaceId)) >= limits().casesPerWorkspacePerDay;
  if (mode === "llm" && (llmMode() === "off" || capped)) mode = "rules";

  step("classify_issue");
  const planned = await planCase({ masked, urgent, service, useLlm: mode === "llm" });
  const plan = planned.plan;
  const plannedRaw = planned.plannedRaw;
  let model = planned.model;
  if (mode === "llm" && planned.mode === "rules") mode = "rules";

  // ---- refusal: no tools, no writer --------------------------------------
  if (plan.refuse) {
    const ref = refusalSteps(plan.refuse);
    const row = await insertCase({
      workspaceId,
      serviceId: service?.id ?? null,
      issueText: masked,
      urgent,
      issueType: plan.issueType,
      coverStatus: "unknown",
      coverDaysLeft: null,
      nextSteps: {
        steps: [ref.intro, ...ref.steps],
        samePro: null,
        safety: null,
        refused: true,
        refuseReason: plan.refuse,
        coverEndsOn: null,
        serviceLabel: service?.applianceLabel ?? null,
      },
      caseSummary: "",
      sources: [],
      toolsPlanned: plannedRaw,
      toolOverrides: [],
      toolsCalled: [],
      mode,
      model,
      promptVersion: PROMPT_VERSION,
      latencyMs: Date.now() - t0,
    });
    await logEvent(workspaceId, "case_created", {
      issue_type: plan.issueType,
      cover_status: "unknown",
      tools_count: 0,
      urgent,
      mode,
    });
    return toCaseResult(row);
  }

  // ---- tools in code, with guardrails -------------------------------------
  const { tools, overrides } = applyGuardrails(plan.tools, {
    hasService: Boolean(service),
    urgent,
    issueType: plan.issueType,
  });
  let cover = {
    status: "unknown" as CoverStatus,
    daysLeft: null as number | null,
    endsOn: null as string | null,
  };
  let history: Awaited<ReturnType<typeof getServiceHistory>> = [];
  let policy: ReturnType<typeof lookupPublicPolicy> = [];
  let safety: string[] | null = null;
  const toolsCalled: ToolName[] = [];

  for (const t of tools) {
    step(t);
    toolsCalled.push(t);
    if (t === "check_cover") cover = checkCover(service);
    if (t === "get_service_history") history = await getServiceHistory(workspaceId, service);
    if (t === "lookup_public_policy")
      policy = lookupPublicPolicy(facts, category, plan.issueType, Boolean(proName));
    if (t === "plan_for_today") safety = planForToday(category, masked);
  }

  // ---- writer -------------------------------------------------------------
  const wantsSamePro =
    Boolean(proName) &&
    (plan.issueType === "fault_came_back" ||
      plan.issueType === "incomplete_or_poor_work" ||
      SAME_PERSON.test(masked));
  const ctx: TemplateCtx = {
    issueType: plan.issueType,
    coverStatus: cover.status,
    daysLeft: cover.daysLeft,
    endsOn: cover.endsOn,
    serviceDate: service?.serviceDate ?? null,
    category,
    proName,
    maskedText: masked,
    wantsSamePro,
  };

  let steps: string[] = [];
  let sameProStep: string | null = null;
  let summary = "";

  step("build_case_summary");
  if (mode === "llm") {
    const w = await runLlm({
      role: "writer",
      system: prompt("writer"),
      user: JSON.stringify({
        issue_type: plan.issueType,
        urgent,
        cover: { status: cover.status, days_left: cover.daysLeft, ends_on: cover.endsOn },
        service: service
          ? {
              category: service.category,
              date: service.serviceDate,
              work: service.workDone.slice(0, 120),
              parts: service.parts?.slice(0, 60) ?? null,
              pro: proName,
            }
          : null,
        history,
        policy: policy.map((f) => ({ key: f.key, fact: f.fact })),
        same_pro: wantsSamePro ? proName : null,
        text: masked,
      }),
      maxOut: 450,
      schema: WriterOutputSchema,
    });
    if (w) {
      model = w.model === "cache" ? writerModel() : w.model;
      steps = w.data.next_steps;
      sameProStep = w.data.same_pro_step ?? null;
      summary = w.data.case_summary;
    } else {
      mode = "rules";
    }
  }
  if (mode !== "llm") {
    steps = stepsFor(ctx);
    summary = summaryFor(ctx);
    if (mode === "rules") model = "rules";
  }

  // ---- post-checks --------------------------------------------------------
  const allowedText = [
    masked,
    service?.workDone,
    service?.parts,
    service?.applianceLabel,
    category ? CATEGORY_LABELS[category as Category] : null,
    ...policy.map((f) => f.fact),
  ]
    .filter(Boolean)
    .join(" ");
  const checked = applyPostChecks(
    { steps, samePro: sameProStep, summary },
    {
      allowedText,
      allowedCategories: category ? [category] : [],
      allowedUrls: facts.map((f) => f.sourceUrl),
    },
  );
  if (checked.blocked.length)
    await logEvent(workspaceId, "nudge_blocked", { count: checked.blocked.length });

  const templateSteps = stepsFor(ctx);
  let finalSteps = checked.steps.slice(0, 5);
  for (const t of templateSteps) {
    if (finalSteps.length >= 3) break;
    if (!finalSteps.includes(t)) finalSteps.push(t);
  }
  finalSteps = finalSteps.slice(0, 5);
  const finalSummary = (checked.summary || summaryFor(ctx)).split(/\s+/).slice(0, 120).join(" ");
  const samePro =
    wantsSamePro && proName
      ? { name: proName, step: checked.samePro ?? sameProTemplate(proName).step }
      : null;

  const row = await insertCase({
    workspaceId,
    serviceId: service?.id ?? null,
    issueText: masked,
    urgent,
    issueType: plan.issueType,
    coverStatus: cover.status,
    coverDaysLeft: cover.daysLeft,
    nextSteps: {
      steps: finalSteps,
      samePro,
      safety,
      refused: false,
      refuseReason: null,
      coverEndsOn: cover.endsOn,
      serviceLabel: service?.applianceLabel ?? null,
    },
    caseSummary: finalSummary,
    sources: toSources(policy),
    toolsPlanned: plannedRaw,
    toolOverrides: overrides,
    toolsCalled,
    mode,
    model,
    promptVersion: PROMPT_VERSION,
    latencyMs: Date.now() - t0,
  });
  await logEvent(workspaceId, "case_created", {
    issue_type: plan.issueType,
    cover_status: cover.status,
    tools_count: toolsCalled.length,
    urgent,
    mode,
  });
  return toCaseResult(row);
}
