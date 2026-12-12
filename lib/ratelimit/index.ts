import "server-only";
import { createHash } from "node:crypto";
import { incrementWindow } from "@/lib/db/queries/rateLimits";

export function windowStartFor(now: Date, windowSeconds: number): Date {
  const ms = windowSeconds * 1000;
  return new Date(Math.floor(now.getTime() / ms) * ms);
}

export function clientIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown"
  );
}

export function rateLimitKey(ip: string, route: string, workspaceId?: string | null): string {
  return createHash("sha256")
    .update(`${ip}|${route}|${workspaceId ?? ""}`)
    .digest("hex");
}

export type RateLimitResult = { ok: boolean; remaining: number; retryAfterSeconds: number };

/** Postgres-backed fixed-window limiter, per hashed IP + route + workspace. */
export async function rateLimit(opts: {
  ip: string;
  route: string;
  workspaceId?: string | null;
  limit: number;
  windowSeconds: number;
  now?: Date;
}): Promise<RateLimitResult> {
  const now = opts.now ?? new Date();
  const start = windowStartFor(now, opts.windowSeconds);
  const count = await incrementWindow(rateLimitKey(opts.ip, opts.route, opts.workspaceId), start);
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((start.getTime() + opts.windowSeconds * 1000 - now.getTime()) / 1000),
  );
  return { ok: count <= opts.limit, remaining: Math.max(0, opts.limit - count), retryAfterSeconds };
}
