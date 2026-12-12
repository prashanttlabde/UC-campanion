import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "../index";
import { homeNotes } from "../schema";

/** Always scoped by workspace_id: another workspace's id returns null. */
export async function getHomeNoteById(workspaceId: string, id: string) {
  const [row] = await db()
    .select()
    .from(homeNotes)
    .where(and(eq(homeNotes.id, id), eq(homeNotes.workspaceId, workspaceId)));
  return row ?? null;
}
