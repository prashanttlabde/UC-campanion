import "server-only";
import { eq } from "drizzle-orm";
import { db } from "../index";
import { policyFacts } from "../schema";

export type PolicyFact = typeof policyFacts.$inferSelect;

export async function listActivePolicyFacts(): Promise<PolicyFact[]> {
  return db().select().from(policyFacts).where(eq(policyFacts.active, true));
}

/** Facts that apply to a category (never "all" unless includeAll). */
export function factsForCategory(facts: PolicyFact[], category: string, includeAll = false) {
  return facts.filter(
    (f) => f.appliesTo.includes(category) || (includeAll && f.appliesTo.includes("all")),
  );
}
