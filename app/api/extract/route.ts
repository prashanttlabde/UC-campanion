import { clientIp, rateLimit } from "@/lib/ratelimit";
import { ensureWorkspace } from "@/lib/session";
import { isSameOrigin } from "@/lib/security/origin";
import { jsonError, jsonOk, RATE_LIMIT_MESSAGE, readJsonLimited } from "@/lib/api";
import { extractDraft } from "@/lib/ai/extract";
import { limits } from "@/lib/ai/limits";
import { countLlmExtractsToday } from "@/lib/db/queries/events";
import { logEvent } from "@/lib/events";
import { ExtractRequestSchema } from "@/lib/validation/case";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError(403, "forbidden", "That request wasn't allowed.");
  const body = await readJsonLimited(request, 8_000);
  const parsed = ExtractRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid",
      parsed.error.issues[0]?.message ?? "Check the text and try again.",
    );
  }

  const ws = await ensureWorkspace();
  const rl = await rateLimit({
    ip: clientIp(request.headers),
    route: "extract",
    workspaceId: ws.id,
    limit: 10,
    windowSeconds: 600,
  });
  if (!rl.ok)
    return jsonError(429, "rate_limited", RATE_LIMIT_MESSAGE, {
      "retry-after": String(rl.retryAfterSeconds),
    });

  const allowLlm = (await countLlmExtractsToday(ws.id)) < limits().extractsPerWorkspacePerDay;
  const result = await extractDraft(parsed.data.text, { allowLlm });
  await logEvent(ws.id, "paste_extracted", { mode: result.mode, fields_found: result.fieldsFound });
  return jsonOk({ draft: result.draft, mode: result.mode, capped: !allowLlm });
}
