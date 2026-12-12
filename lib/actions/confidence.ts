"use server";
import { ensureWorkspace } from "@/lib/session";
import { fail, ok, type Result } from "@/lib/result";
import { logEvent } from "@/lib/events";
import { hasEvent } from "@/lib/db/queries/events";
import { ConfidenceInputSchema, type ConfidenceInput } from "@/lib/validation/confidence";

/** Stores the 2-question confidence check as an anonymous event (enums and numbers only). */
export async function saveConfidence(input: ConfidenceInput): Promise<Result<{ saved: true }>> {
  const parsed = ConfidenceInputSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", "Choose an answer for both questions.");
  const ws = await ensureWorkspace();
  const name = parsed.data.phase === "before" ? "confidence_before" : "confidence_after";
  if (!(await hasEvent(ws.id, name))) {
    await logEvent(ws.id, name, {
      knows_cover: parsed.data.knowsCover,
      likelihood: parsed.data.likelihood,
    });
  }
  return ok({ saved: true });
}
