import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../index";
import { llmUsage } from "../schema";

export type UsageTotals = { tokens: number; requests: number };

export async function addUsage(v: {
  model: string;
  minuteBucket: Date;
  dayBucket: string;
  tokensIn: number;
  tokensOut: number;
  tokensReserved: number;
  mode: string;
}) {
  await db()
    .insert(llmUsage)
    .values({
      model: v.model,
      minuteBucket: v.minuteBucket,
      dayBucket: v.dayBucket,
      tokensIn: v.tokensIn,
      tokensOut: v.tokensOut,
      tokensReserved: v.tokensReserved,
      requests: 1,
      mode: v.mode,
    })
    .onConflictDoUpdate({
      target: [llmUsage.model, llmUsage.minuteBucket],
      set: {
        tokensIn: sql`${llmUsage.tokensIn} + ${v.tokensIn}`,
        tokensOut: sql`${llmUsage.tokensOut} + ${v.tokensOut}`,
        tokensReserved: sql`${llmUsage.tokensReserved} + ${v.tokensReserved}`,
        requests: sql`${llmUsage.requests} + 1`,
      },
    });
}

export type MinuteRow = { bucket: Date; tokens: number; requests: number };

/** Per-minute rows for the last two minute buckets. Tokens are max(actual, reserved). */
export async function usageForRecentMinutes(model: string, fromBucket: Date): Promise<MinuteRow[]> {
  const rows = await db()
    .select({
      bucket: llmUsage.minuteBucket,
      tokens: sql<number>`greatest(${llmUsage.tokensIn} + ${llmUsage.tokensOut}, ${llmUsage.tokensReserved})::int`,
      requests: llmUsage.requests,
    })
    .from(llmUsage)
    .where(and(eq(llmUsage.model, model), sql`${llmUsage.minuteBucket} >= ${fromBucket}`));
  return rows;
}

export async function usageForDay(model: string, dayBucket: string): Promise<UsageTotals> {
  const [r] = await db()
    .select({
      tokens: sql<number>`coalesce(sum(${llmUsage.tokensIn} + ${llmUsage.tokensOut}), 0)::int`,
      requests: sql<number>`coalesce(sum(${llmUsage.requests}), 0)::int`,
    })
    .from(llmUsage)
    .where(and(eq(llmUsage.model, model), eq(llmUsage.dayBucket, dayBucket)));
  return r;
}
