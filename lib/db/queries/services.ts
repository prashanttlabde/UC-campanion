import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "../index";
import { services } from "../schema";

/** Always scoped by workspace_id: another workspace's id returns null. */
export async function getServiceById(workspaceId: string, id: string) {
  const [row] = await db()
    .select()
    .from(services)
    .where(and(eq(services.id, id), eq(services.workspaceId, workspaceId)));
  return row ?? null;
}
