import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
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

export async function listNotes(workspaceId: string, applianceId: string) {
  return db()
    .select()
    .from(homeNotes)
    .where(and(eq(homeNotes.workspaceId, workspaceId), eq(homeNotes.applianceId, applianceId)))
    .orderBy(desc(homeNotes.createdAt));
}

export async function insertNote(workspaceId: string, applianceId: string, body: string) {
  const [row] = await db().insert(homeNotes).values({ workspaceId, applianceId, body }).returning();
  return row;
}

export async function deleteNoteRow(workspaceId: string, id: string): Promise<boolean> {
  const rows = await db()
    .delete(homeNotes)
    .where(and(eq(homeNotes.id, id), eq(homeNotes.workspaceId, workspaceId)))
    .returning({ id: homeNotes.id });
  return rows.length > 0;
}

export async function countNotes(workspaceId: string, applianceId: string): Promise<number> {
  const [row] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(homeNotes)
    .where(and(eq(homeNotes.workspaceId, workspaceId), eq(homeNotes.applianceId, applianceId)));
  return row.n;
}
