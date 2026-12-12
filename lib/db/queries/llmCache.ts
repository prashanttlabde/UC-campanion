import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "../index";
import { llmCache } from "../schema";

const TTL_DAYS = 7;

export async function getCached(key: string): Promise<unknown | null> {
  const [row] = await db().select().from(llmCache).where(eq(llmCache.key, key));
  if (!row) return null;
  const ageMs = Date.now() - row.createdAt.getTime();
  return ageMs <= TTL_DAYS * 86_400_000 ? row.value : null;
}

export async function putCached(key: string, value: unknown): Promise<void> {
  await db()
    .insert(llmCache)
    .values({ key, value })
    .onConflictDoUpdate({ target: llmCache.key, set: { value, createdAt: sql`now()` } });
}

export async function deleteExpiredCache(): Promise<number> {
  const rows = await db()
    .delete(llmCache)
    .where(sql`${llmCache.createdAt} < now() - make_interval(days => ${TTL_DAYS})`)
    .returning({ key: llmCache.key });
  return rows.length;
}
