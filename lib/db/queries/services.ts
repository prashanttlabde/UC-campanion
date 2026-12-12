import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../index";
import { appliances, services } from "../schema";

/** Always scoped by workspace_id: another workspace's id returns null. */
export async function getServiceById(workspaceId: string, id: string) {
  const [row] = await db()
    .select()
    .from(services)
    .where(and(eq(services.id, id), eq(services.workspaceId, workspaceId)));
  return row ?? null;
}

export type ServiceWithAppliance = typeof services.$inferSelect & { applianceLabel: string | null };

export async function listServices(workspaceId: string): Promise<ServiceWithAppliance[]> {
  const rows = await db()
    .select({ s: services, label: appliances.label })
    .from(services)
    .leftJoin(appliances, eq(services.applianceId, appliances.id))
    .where(eq(services.workspaceId, workspaceId))
    .orderBy(desc(services.serviceDate), desc(services.createdAt));
  return rows.map((r) => ({ ...r.s, applianceLabel: r.label }));
}

export async function listServicesForAppliance(workspaceId: string, applianceId: string) {
  return db()
    .select()
    .from(services)
    .where(and(eq(services.workspaceId, workspaceId), eq(services.applianceId, applianceId)))
    .orderBy(desc(services.serviceDate), desc(services.createdAt));
}

export type NewService = typeof services.$inferInsert;

export async function insertService(values: NewService) {
  const [row] = await db().insert(services).values(values).returning();
  return row;
}

export async function updateServiceRow(
  workspaceId: string,
  id: string,
  values: Partial<NewService>,
) {
  const [row] = await db()
    .update(services)
    .set({ ...values, updatedAt: sql`now()` })
    .where(and(eq(services.id, id), eq(services.workspaceId, workspaceId)))
    .returning();
  return row ?? null;
}

export async function deleteServiceRow(workspaceId: string, id: string): Promise<boolean> {
  const rows = await db()
    .delete(services)
    .where(and(eq(services.id, id), eq(services.workspaceId, workspaceId)))
    .returning({ id: services.id });
  return rows.length > 0;
}

export async function countServices(workspaceId: string): Promise<number> {
  const [row] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(services)
    .where(eq(services.workspaceId, workspaceId));
  return row.n;
}

export async function findSampleService(workspaceId: string) {
  const [row] = await db()
    .select()
    .from(services)
    .where(and(eq(services.workspaceId, workspaceId), eq(services.isSample, true)));
  return row ?? null;
}

export async function getServiceWithApplianceById(workspaceId: string, id: string) {
  const [row] = await db()
    .select({ s: services, label: appliances.label })
    .from(services)
    .leftJoin(appliances, eq(services.applianceId, appliances.id))
    .where(and(eq(services.id, id), eq(services.workspaceId, workspaceId)));
  return row ? ({ ...row.s, applianceLabel: row.label } as ServiceWithAppliance) : null;
}
