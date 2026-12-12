import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import {
  createWorkspace,
  findWorkspaceByTokenHash,
  touchWorkspace,
} from "@/lib/db/queries/workspaces";
import { logEvent } from "@/lib/events";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  hashToken,
  newToken,
  shouldTouch,
} from "./token";

export type Workspace = { id: string };

/** Reads the cookie and loads the workspace. Returns null if there is none. */
export const getWorkspace = cache(async (): Promise<Workspace | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await findWorkspaceByTokenHash(hashToken(token));
  if (!row) return null;
  if (shouldTouch(row.lastSeenAt)) await touchWorkspace(row.id);
  return { id: row.id };
});

export async function setSessionCookie(token: string): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/**
 * Creates a workspace if the visitor has none. Cookies can only be written from
 * server actions and route handlers, so call this from those (first write), not
 * from a page render. Pages read with getWorkspace() and treat null as "empty".
 */
export async function ensureWorkspace(): Promise<Workspace> {
  const existing = await getWorkspace();
  if (existing) return existing;
  const token = newToken();
  const row = await createWorkspace(hashToken(token));
  await setSessionCookie(token);
  await logEvent(row.id, "workspace_created");
  return { id: row.id };
}
