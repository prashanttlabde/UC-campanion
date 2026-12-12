import { createHash, timingSafeEqual } from "node:crypto";
import { deleteInactiveWorkspaces } from "@/lib/db/queries/workspaces";
import { deleteOldWindows } from "@/lib/db/queries/rateLimits";
import { deleteExpiredCache } from "@/lib/db/queries/llmCache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const sha = (s: string) => createHash("sha256").update(s).digest();

/** Daily job (Vercel Cron): deletes workspaces unused for 90 days, old rate-limit rows and expired cache. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  const ok = Boolean(secret) && timingSafeEqual(sha(auth), sha(`Bearer ${secret}`));
  if (!ok)
    return Response.json(
      { ok: false, error: { code: "unauthorized", message: "Unauthorized" } },
      { status: 401 },
    );

  const [workspaces, rateLimits, cache] = await Promise.all([
    deleteInactiveWorkspaces(90),
    deleteOldWindows(24),
    deleteExpiredCache(),
  ]);
  return Response.json({
    ok: true,
    data: {
      workspacesDeleted: workspaces,
      rateLimitRowsDeleted: rateLimits,
      cacheRowsDeleted: cache,
    },
  });
}
