import { getWorkspace } from "@/lib/session";
import { isSameOrigin } from "@/lib/security/origin";
import { jsonError, jsonOk, readJsonLimited } from "@/lib/api";
import { getCaseById } from "@/lib/db/queries/cases";
import { upsertFeedback } from "@/lib/db/queries/feedback";
import { FeedbackInputSchema } from "@/lib/validation/case";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError(403, "forbidden", "That request wasn't allowed.");
  const parsed = FeedbackInputSchema.safeParse(await readJsonLimited(request, 2_000));
  if (!parsed.success) return jsonError(400, "invalid", "We couldn't read that answer.");
  const ws = await getWorkspace();
  if (!ws || !(await getCaseById(ws.id, parsed.data.caseId))) {
    return jsonError(404, "not_found", "We couldn't find that case.");
  }
  await upsertFeedback({
    workspaceId: ws.id,
    caseId: parsed.data.caseId,
    rightNextStep: parsed.data.rightNextStep,
    reason: parsed.data.rightNextStep ? null : (parsed.data.reason ?? null),
  });
  return jsonOk({ saved: true });
}
