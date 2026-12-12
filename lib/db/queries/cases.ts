import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../index";
import { cases } from "../schema";

/** Always scoped by workspace_id: another workspace's id returns null. */
export async function getCaseById(workspaceId: string, id: string) {
  const [row] = await db()
    .select()
    .from(cases)
    .where(and(eq(cases.id, id), eq(cases.workspaceId, workspaceId)));
  return row ?? null;
}

export type NewCase = typeof cases.$inferInsert;

export async function insertCase(values: NewCase) {
  const [row] = await db().insert(cases).values(values).returning();
  return row;
}

export async function listCases(workspaceId: string) {
  return db()
    .select()
    .from(cases)
    .where(eq(cases.workspaceId, workspaceId))
    .orderBy(desc(cases.createdAt));
}

export async function resolveCaseRow(
  workspaceId: string,
  id: string,
  outcome: "yes" | "partly" | "no",
) {
  const [row] = await db()
    .update(cases)
    .set({ resolved: outcome, resolvedAt: sql`now()` })
    .where(and(eq(cases.id, id), eq(cases.workspaceId, workspaceId)))
    .returning();
  return row ?? null;
}

/** LLM-assisted cases today (IST), for the per-workspace daily cap. */
export async function countLlmCasesToday(workspaceId: string): Promise<number> {
  const [r] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(cases)
    .where(
      and(
        eq(cases.workspaceId, workspaceId),
        eq(cases.mode, "llm"),
        sql`(${cases.createdAt} at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date`,
      ),
    );
  return r.n;
}
