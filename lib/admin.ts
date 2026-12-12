import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "scc_admin";

const sha = (s: string) => createHash("sha256").update(s).digest();

/** True if `candidate` equals ADMIN_TOKEN (constant time). Always false if the token isn't configured. */
export function tokenMatches(candidate: string | null | undefined): boolean {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected || expected.length < 16 || !candidate) return false;
  return timingSafeEqual(sha(candidate), sha(expected));
}

/** Cookie value is a hash of the token, never the token itself. */
export function adminCookieValue(): string | null {
  const t = process.env.ADMIN_TOKEN;
  return t ? sha(`admin:${t}`).toString("hex") : null;
}

export async function isAdmin(): Promise<boolean> {
  const expected = adminCookieValue();
  const got = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!expected || !got || got.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}
