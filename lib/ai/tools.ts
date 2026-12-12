import "server-only";
import { computeCover, type CoverResult } from "@/lib/cover";
import type { PolicyFact } from "@/lib/db/queries/policyFacts";
import { factsForCategory } from "@/lib/db/queries/policyFacts";
import type { ServiceWithAppliance } from "@/lib/db/queries/services";
import { listServicesForAppliance } from "@/lib/db/queries/services";
import type { IssueType } from "@/lib/validation/enums";
import { planForToday } from "./safety";
import type { SourceItem } from "@/lib/validation/case";

/** check_cover: deterministic, from lib/cover. No service means unknown. */
export function checkCover(service: ServiceWithAppliance | null): CoverResult {
  if (!service) return { status: "unknown", daysLeft: null, endsOn: null };
  return computeCover(service.serviceDate, service.warrantyDays);
}

export type HistoryItem = {
  date: string;
  work: string;
  parts: string | null;
  pro: string | null;
};

/** get_service_history: past services for the same appliance, newest first, trimmed. */
export async function getServiceHistory(
  workspaceId: string,
  service: ServiceWithAppliance | null,
): Promise<HistoryItem[]> {
  if (!service?.applianceId) return [];
  const rows = await listServicesForAppliance(workspaceId, service.applianceId);
  return rows.slice(0, 4).map((r) => ({
    date: r.serviceDate,
    work: r.workDone.slice(0, 80),
    parts: r.parts ? r.parts.slice(0, 40) : null,
    pro: r.proFirstName,
  }));
}

/** lookup_public_policy: rows from policy_facts only. Empty means "none found". */
export function lookupPublicPolicy(
  facts: PolicyFact[],
  category: string | null,
  issueType: IssueType,
  hasPro: boolean,
): PolicyFact[] {
  const out = new Map<string, PolicyFact>();
  if (category) for (const f of factsForCategory(facts, category)) out.set(f.key, f);
  const sameProRelevant =
    hasPro || issueType === "fault_came_back" || issueType === "incomplete_or_poor_work";
  for (const f of facts) {
    if (f.key === "same_professional" && sameProRelevant) out.set(f.key, f);
    if (
      f.key === "support_hours" &&
      (issueType === "cancellation_or_no_show" || issueType === "other")
    ) {
      out.set(f.key, f);
    }
  }
  return [...out.values()];
}

export function toSources(facts: PolicyFact[]): SourceItem[] {
  return facts.map((f) => ({
    key: f.key,
    url: f.sourceUrl,
    checkedOn: String(f.checkedOn).slice(0, 10),
    caveat: f.caveat,
  }));
}

export { planForToday };
