import { classifyByRules, detectRefusal, SAME_PERSON } from "./rules/keywords";
import { samePro, stepsFor, summaryFor, type TemplateCtx } from "./rules/templates";
import type { CoverStatus, IssueType } from "@/lib/validation/enums";

/**
 * Deterministic stand-in for the model (LLM_MODE=mock), used by CI and e2e.
 * It returns well-formed planner, writer and extraction JSON from the input.
 */
export function mockLlm(role: "planner" | "writer" | "extract", user: string): unknown {
  const input = JSON.parse(user) as Record<string, unknown>;
  if (role === "planner") {
    const text = String(input.text ?? "");
    const issue = classifyByRules(text);
    const refuse = detectRefusal(text);
    const tools: string[] = [];
    if (input.service) tools.push("check_cover");
    if (issue === "fault_came_back" || issue === "damage") tools.push("lookup_public_policy");
    if (SAME_PERSON.test(text) || /again|phir|fir se/i.test(text))
      tools.push("get_service_history");
    if (input.urgent === true) tools.push("plan_for_today");
    return {
      issue_type: issue,
      confidence: 0.9,
      tools,
      refuse: Boolean(refuse),
      refuse_reason: refuse,
    };
  }
  if (role === "writer") {
    const cover = (input.cover ?? {}) as {
      status?: CoverStatus;
      days_left?: number | null;
      ends_on?: string | null;
    };
    const svc = (input.service ?? null) as {
      category?: string;
      date?: string;
      pro?: string | null;
    } | null;
    const ctx: TemplateCtx = {
      issueType: input.issue_type as IssueType,
      coverStatus: cover.status ?? "unknown",
      daysLeft: cover.days_left ?? null,
      endsOn: cover.ends_on ?? null,
      serviceDate: svc?.date ?? null,
      category: svc?.category ?? null,
      proName: svc?.pro ?? null,
      maskedText: String(input.text ?? ""),
      wantsSamePro: Boolean(input.same_pro),
    };
    return {
      next_steps: stepsFor(ctx),
      same_pro_step: input.same_pro ? samePro(String(input.same_pro)).step : null,
      case_summary: summaryFor(ctx),
    };
  }
  return {};
}
