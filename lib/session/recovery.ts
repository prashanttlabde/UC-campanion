import { randomInt, scryptSync } from "node:crypto";
import { WORDS } from "./wordlist";

export const CODE_WORDS = 4;

export function generateCode(): string {
  return Array.from({ length: CODE_WORDS }, () => WORDS[randomInt(WORDS.length)]).join(" ");
}

/** Lowercases and accepts spaces, dashes or commas between words. Returns null if malformed. */
export function normalizeCode(input: string): string | null {
  const parts = input
    .toLowerCase()
    .split(/[\s,\-_.]+/)
    .filter(Boolean);
  if (parts.length !== CODE_WORDS) return null;
  const known = new Set(WORDS);
  return parts.every((p) => known.has(p)) ? parts.join(" ") : null;
}

/**
 * scrypt with a server-side pepper as salt. Deterministic, so the hash can be
 * looked up by equality when someone opens their data on another device.
 * (The code space is ~2^30; scrypt cost and the restore rate limit make
 * guessing impractical, and the data holds no personal details.)
 */
export function hashCode(code: string, pepper: string): string {
  if (!pepper) throw new Error("RECOVERY_PEPPER is not set");
  return scryptSync(code, pepper, 32).toString("hex");
}
