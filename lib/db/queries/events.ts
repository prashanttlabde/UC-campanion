import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../index";
import { events } from "../schema";

/** AI-assisted extractions today (IST), for the per-workspace daily cap. */
export async function countLlmExtractsToday(workspaceId: string): Promise<number> {
  const [r] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(events)
    .where(
      and(
        eq(events.workspaceId, workspaceId),
        eq(events.name, "paste_extracted"),
        sql`${events.props}->>'mode' = 'llm'`,
        sql`(${events.createdAt} at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date`,
      ),
    );
  return r.n;
}

export async function hasEvent(
  workspaceId: string,
  name: (typeof events.$inferSelect)["name"],
): Promise<boolean> {
  const [r] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(events)
    .where(and(eq(events.workspaceId, workspaceId), eq(events.name, name)));
  return r.n > 0;
}
