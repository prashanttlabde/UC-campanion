import "server-only";
import { and, eq } from "drizzle-orm";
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
