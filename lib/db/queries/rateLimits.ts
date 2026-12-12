import "server-only";
import { lt, sql } from "drizzle-orm";
import { db } from "../index";
import { rateLimits } from "../schema";

/** Atomically increments the counter for (key, window) and returns the new count. */
export async function incrementWindow(key: string, windowStart: Date): Promise<number> {
  const [row] = await db()
    .insert(rateLimits)
    .values({ key, windowStart, count: 1 })
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.windowStart],
      set: { count: sql`${rateLimits.count} + 1` },
    })
    .returning({ count: rateLimits.count });
  return row.count;
}

export async function deleteOldWindows(olderThanHours = 24): Promise<number> {
  const rows = await db()
    .delete(rateLimits)
    .where(lt(rateLimits.windowStart, sql`now() - make_interval(hours => ${olderThanHours})`))
    .returning({ key: rateLimits.key });
  return rows.length;
}
