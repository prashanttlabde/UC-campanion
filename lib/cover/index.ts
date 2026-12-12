import type { CoverStatus } from "@/lib/validation/enums";

export type CoverResult = {
  status: CoverStatus;
  /** Days left, 0 on the last day. Null unless status is "inside". */
  daysLeft: number | null;
  /** Last covered day (YYYY-MM-DD). Null when unknown. */
  endsOn: string | null;
};

const DAY_MS = 86_400_000;

/** Today's calendar date in India (YYYY-MM-DD), regardless of the server's timezone. */
export function istToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

function toUtcMs(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function diffDays(fromYmd: string, toYmd: string): number {
  return Math.round((toUtcMs(toYmd) - toUtcMs(fromYmd)) / DAY_MS);
}

export function addDays(ymd: string, days: number): string {
  return new Date(toUtcMs(ymd) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Cover window: starts on the service day and ends `warrantyDays` later.
 * A service done today with 30 days has 30 days left; 10 days ago has 20 left;
 * on day 30 it is the last covered day (0 left); day 31 is outside.
 * The service day itself is inside the window. All dates are IST calendar days.
 */
export function computeCover(
  serviceDate: string,
  warrantyDays: number | null,
  now: Date = new Date(),
): CoverResult {
  if (warrantyDays === null || !Number.isFinite(warrantyDays) || warrantyDays < 0) {
    return { status: "unknown", daysLeft: null, endsOn: null };
  }
  const endsOn = addDays(serviceDate, warrantyDays);
  const left = diffDays(istToday(now), endsOn);
  return left >= 0
    ? { status: "inside", daysLeft: left, endsOn }
    : { status: "outside", daysLeft: null, endsOn };
}

/** "2 Jan", or "2 Jan 2027" when the year isn't the current IST year. */
export function formatDay(ymd: string, now: Date = new Date()): string {
  const sameYear = ymd.slice(0, 4) === istToday(now).slice(0, 4);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  }).format(new Date(`${ymd}T00:00:00Z`));
}
