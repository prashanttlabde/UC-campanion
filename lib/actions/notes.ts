"use server";
import { revalidatePath } from "next/cache";
import { getWorkspace } from "@/lib/session";
import { fail, ok, type Result } from "@/lib/result";
import { maskText } from "@/lib/privacy/mask";
import { getApplianceById } from "@/lib/db/queries/appliances";
import { countNotes, deleteNoteRow, insertNote } from "@/lib/db/queries/homeNotes";
import { IdSchema, NoteInputSchema } from "@/lib/validation/service";

const MAX_NOTES_PER_APPLIANCE = 30;

export async function addHomeNote(input: {
  applianceId: string;
  body: string;
}): Promise<Result<{ id: string }>> {
  const parsed = NoteInputSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", parsed.error.issues[0]?.message ?? "Check the note.");
  const ws = await getWorkspace();
  if (!ws || !(await getApplianceById(ws.id, parsed.data.applianceId))) {
    return fail("not_found", "We couldn't find that appliance or area.");
  }
  if ((await countNotes(ws.id, parsed.data.applianceId)) >= MAX_NOTES_PER_APPLIANCE) {
    return fail("limit", "That's a lot of notes. Delete one to add another.");
  }
  const body = maskText(parsed.data.body).slice(0, 300);
  const row = await insertNote(ws.id, parsed.data.applianceId, body);
  revalidatePath("/app/cover/notes", "layout");
  return ok({ id: row.id });
}

export async function deleteHomeNote(id: string): Promise<Result<{ deleted: true }>> {
  if (!IdSchema.safeParse(id).success) return fail("invalid", "We couldn't find that note.");
  const ws = await getWorkspace();
  if (!ws || !(await deleteNoteRow(ws.id, id)))
    return fail("not_found", "We couldn't find that note.");
  revalidatePath("/app/cover/notes", "layout");
  return ok({ deleted: true });
}
