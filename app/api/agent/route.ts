import { clientIp, rateLimit } from "@/lib/ratelimit";
import { ensureWorkspace } from "@/lib/session";
import { isSameOrigin } from "@/lib/security/origin";
import { jsonError, RATE_LIMIT_MESSAGE, readJsonLimited } from "@/lib/api";
import { runCase } from "@/lib/ai/orchestrator";
import { getServiceById } from "@/lib/db/queries/services";
import { AgentRequestSchema } from "@/lib/validation/case";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return jsonError(403, "forbidden", "That request wasn't allowed.");
  const body = await readJsonLimited(request, 8_000);
  const parsed = AgentRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid",
      parsed.error.issues[0]?.message ?? "Check what you wrote and try again.",
    );
  }

  const ws = await ensureWorkspace();
  const rl = await rateLimit({
    ip: clientIp(request.headers),
    route: "agent",
    workspaceId: ws.id,
    limit: 10,
    windowSeconds: 600,
  });
  if (!rl.ok)
    return jsonError(429, "rate_limited", RATE_LIMIT_MESSAGE, {
      "retry-after": String(rl.retryAfterSeconds),
    });

  const { serviceId, text, urgent } = parsed.data;
  if (serviceId && !(await getServiceById(ws.id, serviceId))) {
    return jsonError(
      404,
      "not_found",
      "We couldn't find that service. Pick another or choose none.",
    );
  }

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`));
      try {
        const result = await runCase({
          workspaceId: ws.id,
          serviceId: serviceId ?? null,
          text,
          urgent,
          onStep: (name) => send({ type: "tool", name }),
        });
        send({ type: "result", case: result });
      } catch {
        send({
          type: "error",
          code: "server",
          message: "Something went wrong on our side. Your text is still here. Try again.",
        });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
    },
  });
}
