import "server-only";
import { db } from "../index";
import { checklists } from "../schema";

export async function listChecklists(): Promise<Record<string, string[]>> {
  const rows = await db().select().from(checklists);
  return Object.fromEntries(rows.map((r) => [r.category, r.items]));
}
