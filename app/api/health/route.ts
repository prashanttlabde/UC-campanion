export const runtime = "nodejs";

export function GET() {
  return Response.json({ ok: true, sha: process.env.VERCEL_GIT_COMMIT_SHA ?? "dev" });
}
