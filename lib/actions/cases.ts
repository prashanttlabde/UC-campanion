"use server";
import { revalidatePath } from "next/cache";
import { getWorkspace } from "@/lib/session";
import { fail, ok, type Result } from "@/lib/result";
import { logEvent } from "@/lib/events";
import { getCaseById, resolveCaseRow } from "@/lib/db/queries/cases";
import { IdSchema } from "@/lib/validation/service";
import { z } from "zod";

const OutcomeSchema = z.enum(["yes", "partly", "no"]);

export async function resolveCase(input: {
  id: string;
  outcome: string;
}): Promise<Result<{ resolvedAt: string }>> {
  const id = IdSchema.safeParse(input.id);
  const outcome = OutcomeSchema.safeParse(input.outcome);
  if (!id.success || !outcome.success) return fail("invalid", "We couldn't read that answer.");
  const ws = await getWorkspace();
  const existing = ws ? await getCaseById(ws.id, id.data) : null;
  if (!ws || !existing) return fail("not_found", "We couldn't find that case.");
  const row = await resolveCaseRow(ws.id, id.data, outcome.data);
  if (!row?.resolvedAt) return fail("not_found", "We couldn't find that case.");
  const days = Math.max(
    0,
    Math.floor((row.resolvedAt.getTime() - existing.createdAt.getTime()) / 86_400_000),
  );
  await logEvent(ws.id, "case_resolved", { outcome: outcome.data, days_to_resolve: days });
  revalidatePath("/app/cover/cases", "layout");
  return ok({ resolvedAt: row.resolvedAt.toISOString() });
}
