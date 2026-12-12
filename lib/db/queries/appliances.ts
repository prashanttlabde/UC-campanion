import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "../index";
import { appliances } from "../schema";

/** Always scoped by workspace_id: another workspace's id returns null. */
export async function getApplianceById(workspaceId: string, id: string) {
  const [row] = await db()
    .select()
    .from(appliances)
    .where(and(eq(appliances.id, id), eq(appliances.workspaceId, workspaceId)));
  return row ?? null;
}

export async function listAppliances(workspaceId: string) {
  return db()
    .select()
    .from(appliances)
    .where(eq(appliances.workspaceId, workspaceId))
    .orderBy(asc(appliances.label));
}

export async function findApplianceByLabel(workspaceId: string, label: string) {
  const [row] = await db()
    .select()
    .from(appliances)
    .where(
      and(
        eq(appliances.workspaceId, workspaceId),
        sql`lower(${appliances.label}) = lower(${label})`,
      ),
    );
  return row ?? null;
}

export async function insertAppliance(workspaceId: string, label: string, category: string) {
  const [row] = await db().insert(appliances).values({ workspaceId, label, category }).returning();
  return row;
}

export async function countAppliances(workspaceId: string): Promise<number> {
  const [row] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(appliances)
    .where(eq(appliances.workspaceId, workspaceId));
  return row.n;
}
