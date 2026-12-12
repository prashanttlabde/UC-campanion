import "server-only";
import { and, eq } from "drizzle-orm";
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
