import { createHash, randomBytes } from "node:crypto";

export const SESSION_COOKIE = "scc_ws";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** 256-bit random secret; only its SHA-256 hash is stored in the database. */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const LAST_SEEN_REFRESH_MS = 60 * 60 * 1000;

export function shouldTouch(lastSeenAt: Date, now: Date = new Date()): boolean {
  return now.getTime() - lastSeenAt.getTime() >= LAST_SEEN_REFRESH_MS;
}
