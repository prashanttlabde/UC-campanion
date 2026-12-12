import "server-only";
import { istToday } from "@/lib/cover";
import {
  addUsage,
  usageForDay,
  usageForRecentMinutes,
  type MinuteRow,
  type UsageTotals,
} from "@/lib/db/queries/llmUsage";
import { limits } from "./limits";

type Limits = ReturnType<typeof limits>;

export function minuteBucketFor(now: Date): Date {
  return new Date(Math.floor(now.getTime() / 60_000) * 60_000);
}

/** Rough token estimate before a call: characters / 4 plus the output cap. */
export function estimateTokens(promptChars: number, maxOut: number): number {
  return Math.ceil(promptChars / 4) + maxOut;
}

/**
 * Pure decision: may this model take a call of `est` tokens right now?
 * Skips at 85% of TPM, at 90% of TPD (and never dips into the daily reserve),
 * and when requests are near their limits.
 */
export function budgetAllows(
  minute: UsageTotals,
  day: UsageTotals,
  est: number,
  l: Limits,
): boolean {
  if (minute.tokens + est > l.tpm * l.tpmGuard) return false;
  if (minute.requests + 1 > l.rpm * l.tpmGuard) return false;
  const dayCap = Math.min(l.tpd * l.tpdGuard, l.tpd - l.dailyReserveTokens);
  if (day.tokens + est > dayCap) return false;
  if (day.requests + 1 > l.rpd * l.tpdGuard) return false;
  return true;
}

/**
 * Approximates Groq's rolling 60 s window from per-minute buckets: the current
 * minute counts fully, the previous minute counts for the part of it still inside the window.
 */
export function rollingMinute(rows: MinuteRow[], now: Date): UsageTotals {
  const cur = minuteBucketFor(now).getTime();
  const frac = 1 - (now.getTime() - cur) / 60_000;
  let tokens = 0;
  let requests = 0;
  for (const r of rows) {
    const w = r.bucket.getTime() === cur ? 1 : r.bucket.getTime() === cur - 60_000 ? frac : 0;
    tokens += r.tokens * w;
    requests += r.requests * w;
  }
  return { tokens: Math.ceil(tokens), requests: Math.ceil(requests) };
}

export async function checkBudget(model: string, est: number, now = new Date()): Promise<boolean> {
  try {
    const [minute, day] = await Promise.all([
      usageForRecentMinutes(model, new Date(minuteBucketFor(now).getTime() - 60_000)).then((rows) =>
        rollingMinute(rows, now),
      ),
      usageForDay(model, istToday(now)),
    ]);
    return budgetAllows(minute, day, est, limits());
  } catch {
    return true; // never block on a bookkeeping failure
  }
}

export async function recordUsage(
  model: string,
  usage: { tokensIn: number; tokensOut: number; tokensReserved: number },
  mode: string,
  now = new Date(),
): Promise<void> {
  try {
    await addUsage({
      model,
      minuteBucket: minuteBucketFor(now),
      dayBucket: istToday(now),
      ...usage,
      mode,
    });
  } catch {
    // bookkeeping only
  }
}
