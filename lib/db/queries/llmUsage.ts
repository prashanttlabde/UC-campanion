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
      requests: 1,
      mode: v.mode,
    })
    .onConflictDoUpdate({
      target: [llmUsage.model, llmUsage.minuteBucket],
      set: {
        tokensIn: sql`${llmUsage.tokensIn} + ${v.tokensIn}`,
        tokensOut: sql`${llmUsage.tokensOut} + ${v.tokensOut}`,
        requests: sql`${llmUsage.requests} + 1`,
      },
    });
}

export async function usageForMinute(model: string, minuteBucket: Date): Promise<UsageTotals> {
  const [r] = await db()
    .select({
      tokens: sql<number>`coalesce(sum(${llmUsage.tokensIn} + ${llmUsage.tokensOut}), 0)::int`,
      requests: sql<number>`coalesce(sum(${llmUsage.requests}), 0)::int`,
    })
    .from(llmUsage)
    .where(and(eq(llmUsage.model, model), eq(llmUsage.minuteBucket, minuteBucket)));
  return r;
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
