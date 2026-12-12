"use server";
import { revalidatePath } from "next/cache";
import { ensureWorkspace, getWorkspace } from "@/lib/session";
import { fail, ok, type Result } from "@/lib/result";
import { maskText } from "@/lib/privacy/mask";
import { logEvent } from "@/lib/events";
import { addDays, istToday } from "@/lib/cover";
import {
  countAppliances,
  findApplianceByLabel,
  getApplianceById,
  insertAppliance,
} from "@/lib/db/queries/appliances";
import {
  countServices,
  deleteServiceRow,
  findSampleService,
  getServiceById,
  insertService,
  updateServiceRow,
} from "@/lib/db/queries/services";
import { ServiceInputSchema, IdSchema, type ServiceInput } from "@/lib/validation/service";

const MAX_SERVICES = 100;
const MAX_APPLIANCES = 50;

type Parsed = ReturnType<typeof ServiceInputSchema.parse>;

async function resolveAppliance(workspaceId: string, v: Parsed): Promise<string | null> {
  if (v.applianceId) {
    const a = await getApplianceById(workspaceId, v.applianceId);
    return a ? a.id : null;
  }
  const label = maskText(v.applianceLabel ?? "").slice(0, 40);
  if (!label) return null;
  const existing = await findApplianceByLabel(workspaceId, label);
  if (existing) return existing.id;
  if ((await countAppliances(workspaceId)) >= MAX_APPLIANCES) return null;
  return (await insertAppliance(workspaceId, label, v.category)).id;
}

function columns(v: Parsed) {
  return {
    category: v.category,
    serviceDate: v.serviceDate,
    workDone: maskText(v.workDone),
    parts: v.parts ? maskText(v.parts) : null,
    amountPaid: v.amountPaid == null ? null : String(v.amountPaid),
    warrantyDays: v.warrantyDays,
    proFirstName: v.proFirstName ?? null,
  };
}

export async function createService(input: ServiceInput): Promise<Result<{ id: string }>> {
  const parsed = ServiceInputSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", parsed.error.issues[0]?.message ?? "Check the form.");
  const ws = await ensureWorkspace();
  if ((await countServices(ws.id)) >= MAX_SERVICES) {
    return fail("limit", "You've reached the limit for this concept. Delete one to add another.");
  }
  const applianceId = await resolveAppliance(ws.id, parsed.data);
  if (!applianceId)
    return fail("appliance", "We couldn't use that appliance or area. Try another name.");
  const row = await insertService({
    workspaceId: ws.id,
    applianceId,
    source: parsed.data.source,
    isSample: false,
    ...columns(parsed.data),
  });
  await logEvent(ws.id, "service_logged", {
    category: parsed.data.category,
    source: parsed.data.source,
    has_warranty: parsed.data.warrantyDays !== null,
  });
  revalidatePath("/app", "layout");
  return ok({ id: row.id });
}

export async function updateService(
  id: string,
  input: ServiceInput,
): Promise<Result<{ id: string }>> {
  if (!IdSchema.safeParse(id).success) return fail("invalid", "We couldn't find that service.");
  const parsed = ServiceInputSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", parsed.error.issues[0]?.message ?? "Check the form.");
  const ws = await getWorkspace();
  if (!ws) return fail("not_found", "We couldn't find that service.");
  const applianceId = await resolveAppliance(ws.id, parsed.data);
  if (!applianceId)
    return fail("appliance", "We couldn't use that appliance or area. Try another name.");
  const row = await updateServiceRow(ws.id, id, { applianceId, ...columns(parsed.data) });
  if (!row) return fail("not_found", "We couldn't find that service.");
  revalidatePath("/app", "layout");
  return ok({ id: row.id });
}

export async function deleteService(id: string): Promise<Result<{ deleted: true }>> {
  if (!IdSchema.safeParse(id).success) return fail("invalid", "We couldn't find that service.");
  const ws = await getWorkspace();
  if (!ws || !(await getServiceById(ws.id, id)))
    return fail("not_found", "We couldn't find that service.");
  await deleteServiceRow(ws.id, id);
  revalidatePath("/app", "layout");
  return ok({ deleted: true });
}

/** Adds one clearly labelled SAMPLE: an AC repair 10 days ago with 30 warranty days. */
export async function createSample(): Promise<Result<{ id: string }>> {
  const ws = await ensureWorkspace();
  const existing = await findSampleService(ws.id);
  if (existing) return ok({ id: existing.id });
  const label = "Bedroom AC (sample)";
  const appliance =
    (await findApplianceByLabel(ws.id, label)) ?? (await insertAppliance(ws.id, label, "ac"));
  const row = await insertService({
    workspaceId: ws.id,
    applianceId: appliance.id,
    category: "ac",
    serviceDate: addDays(istToday(), -10),
    workDone: "Gas refill and filter clean",
    parts: "Capacitor",
    warrantyDays: 30,
    proFirstName: "Ramesh",
    source: "form",
    isSample: true,
  });
  await logEvent(ws.id, "service_logged", { category: "ac", source: "sample", has_warranty: true });
  revalidatePath("/app", "layout");
  return ok({ id: row.id });
}
