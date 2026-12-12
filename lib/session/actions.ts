"use server";
import { headers } from "next/headers";
import { fail, ok, type Result } from "@/lib/result";
import { logEvent } from "@/lib/events";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import {
  deleteWorkspaceData,
  findWorkspaceByRecoveryHash,
  recoveryHashTaken,
  rotateToken,
  setRecoveryHash,
} from "@/lib/db/queries/workspaces";
import { DeleteConfirmSchema, RestoreCodeSchema } from "@/lib/validation/session";
import { clearSessionCookie, ensureWorkspace, getWorkspace, setSessionCookie } from "./index";
import { generateCode, hashCode, normalizeCode } from "./recovery";
import { hashToken, newToken } from "./token";

function pepper(): string {
  const p = process.env.RECOVERY_PEPPER;
  if (!p) throw new Error("RECOVERY_PEPPER is not set");
  return p;
}

/** Shows a fresh code once. Any earlier code stops working. */
export async function createRecoveryCode(): Promise<Result<{ code: string }>> {
  const ws = await ensureWorkspace();
  for (let i = 0; i < 5; i++) {
    const code = generateCode();
    const hash = hashCode(code, pepper());
    if (await recoveryHashTaken(hash, ws.id)) continue;
    await setRecoveryHash(ws.id, hash);
    return ok({ code });
  }
  return fail("try_again", "Couldn't make a code. Please try again.");
}

/** Opens an existing workspace on this device. The previous device's cookie stops working. */
export async function restoreWithCode(input: {
  code: string;
}): Promise<Result<{ restored: true }>> {
  const parsed = RestoreCodeSchema.safeParse(input);
  if (!parsed.success)
    return fail("invalid", parsed.error.issues[0]?.message ?? "Check your code.");

  const limited = await rateLimit({
    ip: clientIp(await headers()),
    route: "restore",
    limit: 10,
    windowSeconds: 600,
  });
  if (!limited.ok) {
    return fail("rate_limited", "Too many tries. Please wait a few minutes and try again.");
  }

  const code = normalizeCode(parsed.data.code);
  const found = code ? await findWorkspaceByRecoveryHash(hashCode(code, pepper())) : null;
  if (!found)
    return fail("not_found", "We couldn't find that code. Check the 4 words and try again.");

  const token = newToken();
  await rotateToken(found.id, hashToken(token));
  await setSessionCookie(token);
  await logEvent(found.id, "recovery_used");
  return ok({ restored: true });
}

/** Deletes every row for this workspace and clears the cookie. */
export async function deleteAllData(input: {
  confirm: string;
}): Promise<Result<{ deleted: true }>> {
  const parsed = DeleteConfirmSchema.safeParse(input);
  if (!parsed.success) return fail("invalid", "Type DELETE to confirm.");
  const ws = await getWorkspace();
  if (ws) await deleteWorkspaceData(ws.id);
  await clearSessionCookie();
  await logEvent(null, "data_deleted");
  return ok({ deleted: true });
}
