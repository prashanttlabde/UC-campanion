import "server-only";
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "../index";
import { workspaces } from "../schema";

export async function createWorkspace(tokenHash: string) {
  const [row] = await db().insert(workspaces).values({ tokenHash }).returning();
  return row;
}

export async function findWorkspaceByTokenHash(tokenHash: string) {
  const [row] = await db().select().from(workspaces).where(eq(workspaces.tokenHash, tokenHash));
  return row ?? null;
}

export async function touchWorkspace(id: string) {
  await db()
    .update(workspaces)
    .set({ lastSeenAt: sql`now()` })
    .where(eq(workspaces.id, id));
}

export async function setRecoveryHash(id: string, recoveryHash: string) {
  await db().update(workspaces).set({ recoveryHash }).where(eq(workspaces.id, id));
}

export async function findWorkspaceByRecoveryHash(recoveryHash: string) {
  const [row] = await db()
    .select()
    .from(workspaces)
    .where(eq(workspaces.recoveryHash, recoveryHash));
  return row ?? null;
}

export async function rotateToken(id: string, tokenHash: string) {
  await db()
    .update(workspaces)
    .set({ tokenHash, lastSeenAt: sql`now()` })
    .where(eq(workspaces.id, id));
}

/** Cascades through every workspace table. Events are detached (workspace_id set null). */
export async function deleteWorkspaceData(id: string) {
  await db().delete(workspaces).where(eq(workspaces.id, id));
}

export async function deleteInactiveWorkspaces(days: number): Promise<number> {
  const rows = await db()
    .delete(workspaces)
    .where(lt(workspaces.lastSeenAt, sql`now() - make_interval(days => ${days})`))
    .returning({ id: workspaces.id });
  return rows.length;
}

export async function recoveryHashTaken(hash: string, exceptId: string): Promise<boolean> {
  const [row] = await db()
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(and(eq(workspaces.recoveryHash, hash), sql`${workspaces.id} <> ${exceptId}`));
  return Boolean(row);
}
