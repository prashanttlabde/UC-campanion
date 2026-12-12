import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA ?? "dev";
  try {
    await db().execute(sql`select 1`);
    return Response.json({ ok: true, db: "up", sha });
  } catch {
    return Response.json({ ok: false, db: "down", sha }, { status: 503 });
  }
}
