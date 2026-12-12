import type { CaseResult } from "@/lib/validation/case";
import { CaseResultSchema } from "@/lib/validation/case";
import type { cases } from "@/lib/db/schema";

type Row = typeof cases.$inferSelect;

type Stored = {
  steps?: string[];
  samePro?: { name: string; step: string } | null;
  safety?: string[] | null;
  refused?: boolean;
  refuseReason?: string | null;
  coverEndsOn?: string | null;
  serviceLabel?: string | null;
};

/** DB row to the object the UI renders. */
export function toCaseResult(row: Row): CaseResult {
  const s = (row.nextSteps ?? {}) as Stored;
  return CaseResultSchema.parse({
    id: row.id,
    issueType: row.issueType,
    coverStatus: row.coverStatus,
    coverDaysLeft: row.coverDaysLeft,
    coverEndsOn: s.coverEndsOn ?? null,
    urgent: row.urgent,
    refused: s.refused ?? false,
    refuseReason: s.refuseReason ?? null,
    steps: s.steps ?? [],
    samePro: s.samePro ?? null,
    safetySteps: s.safety ?? null,
    caseSummary: row.caseSummary,
    sources: row.sources ?? [],
    mode: row.mode === "rules" || row.mode === "sample" ? row.mode : "llm",
    serviceLabel: s.serviceLabel ?? null,
    createdAt: row.createdAt.toISOString(),
    resolved: row.resolved,
    resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
  });
}
