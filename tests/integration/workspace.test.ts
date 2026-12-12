import { afterAll, describe, expect, it } from "vitest";
import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";
import {
  createWorkspace,
  deleteInactiveWorkspaces,
  deleteWorkspaceData,
  findWorkspaceByRecoveryHash,
  findWorkspaceByTokenHash,
  setRecoveryHash,
} from "@/lib/db/queries/workspaces";
import { getServiceById } from "@/lib/db/queries/services";
import { getCaseById } from "@/lib/db/queries/cases";
import { getHomeNoteById } from "@/lib/db/queries/homeNotes";
import { getApplianceById } from "@/lib/db/queries/appliances";
import { deleteOldWindows } from "@/lib/db/queries/rateLimits";
import { rateLimit } from "@/lib/ratelimit";
import { hashToken, newToken } from "@/lib/session/token";

const hasDb = Boolean(process.env.DATABASE_URL);

async function seedWorkspace() {
  const ws = await createWorkspace(hashToken(newToken()));
  const [app] = await db()
    .insert(s.appliances)
    .values({ workspaceId: ws.id, label: "Bedroom AC", category: "ac" })
    .returning();
  const [svc] = await db()
    .insert(s.services)
    .values({
      workspaceId: ws.id,
      applianceId: app.id,
      category: "ac",
      serviceDate: "2026-12-02",
      workDone: "Gas refill",
      warrantyDays: 30,
    })
    .returning();
  const [note] = await db()
    .insert(s.homeNotes)
    .values({ workspaceId: ws.id, applianceId: app.id, body: "Balcony unit" })
    .returning();
  const [cs] = await db()
    .insert(s.cases)
    .values({
      workspaceId: ws.id,
      serviceId: svc.id,
      issueText: "again not cooling",
      issueType: "fault_came_back",
      coverStatus: "inside",
      coverDaysLeft: 20,
      nextSteps: ["a"],
      caseSummary: "summary",
      sources: [],
      model: "test",
      latencyMs: 1,
    })
    .returning();
  await db().insert(s.feedback).values({ workspaceId: ws.id, caseId: cs.id, rightNextStep: true });
  await db().insert(s.events).values({ workspaceId: ws.id, name: "case_created", props: {} });
  return { ws, app, svc, note, cs };
}

const created: string[] = [];

describe.skipIf(!hasDb)("workspace isolation and deletion (Neon test branch)", () => {
  afterAll(async () => {
    if (created.length) await db().delete(s.workspaces).where(inArray(s.workspaces.id, created));
  });

  it("a workspace cannot read another workspace's service, case, note or appliance by id", async () => {
    const a = await seedWorkspace();
    const b = await seedWorkspace();
    created.push(a.ws.id, b.ws.id);

    expect((await getServiceById(a.ws.id, a.svc.id))?.id).toBe(a.svc.id);
    expect(await getServiceById(b.ws.id, a.svc.id)).toBeNull();
    expect(await getCaseById(b.ws.id, a.cs.id)).toBeNull();
    expect(await getHomeNoteById(b.ws.id, a.note.id)).toBeNull();
    expect(await getApplianceById(b.ws.id, a.app.id)).toBeNull();
    expect((await getCaseById(a.ws.id, a.cs.id))?.id).toBe(a.cs.id);
  });

  it("deleteAllData leaves zero rows for the workspace", async () => {
    const x = await seedWorkspace();
    const other = await seedWorkspace();
    created.push(x.ws.id, other.ws.id);

    await deleteWorkspaceData(x.ws.id);

    const id = x.ws.id;
    const tables = [
      [s.workspaces, s.workspaces.id],
      [s.appliances, s.appliances.workspaceId],
      [s.services, s.services.workspaceId],
      [s.homeNotes, s.homeNotes.workspaceId],
      [s.cases, s.cases.workspaceId],
      [s.feedback, s.feedback.workspaceId],
      [s.events, s.events.workspaceId],
    ] as const;
    for (const [table, col] of tables) {
      const rows = await db()
        .select({ n: sql<number>`count(*)::int` })
        .from(table)
        .where(eq(col, id));
      expect(rows[0].n, String(table)).toBe(0);
    }
    // another workspace is untouched
    expect((await getServiceById(other.ws.id, other.svc.id))?.id).toBe(other.svc.id);
  });

  it("finds a workspace by token hash and by recovery hash", async () => {
    const token = newToken();
    const ws = await createWorkspace(hashToken(token));
    created.push(ws.id);
    expect((await findWorkspaceByTokenHash(hashToken(token)))?.id).toBe(ws.id);
    expect(await findWorkspaceByTokenHash(hashToken("nope"))).toBeNull();
    await setRecoveryHash(ws.id, "hash-for-test-" + ws.id);
    expect((await findWorkspaceByRecoveryHash("hash-for-test-" + ws.id))?.id).toBe(ws.id);
  });

  it("stores only a token hash, never the token", async () => {
    const token = newToken();
    const ws = await createWorkspace(hashToken(token));
    created.push(ws.id);
    expect(ws.tokenHash).not.toBe(token);
    expect(ws.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("cleanup deletes only inactive workspaces", async () => {
    const old = await createWorkspace(hashToken(newToken()));
    const fresh = await createWorkspace(hashToken(newToken()));
    created.push(old.id, fresh.id);
    await db()
      .update(s.workspaces)
      .set({ lastSeenAt: sql`now() - interval '91 days'` })
      .where(eq(s.workspaces.id, old.id));
    const n = await deleteInactiveWorkspaces(90);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(await findWorkspaceByTokenHash(old.tokenHash)).toBeNull();
    expect(await findWorkspaceByTokenHash(fresh.tokenHash)).not.toBeNull();
  });
});

describe.skipIf(!hasDb)("rate limiter (Neon test branch)", () => {
  it("allows up to the limit then blocks, per key", async () => {
    const ip = "test-" + Math.random().toString(36).slice(2);
    const opts = { ip, route: "agent", limit: 3, windowSeconds: 600 };
    const results = [];
    for (let i = 0; i < 5; i++) results.push((await rateLimit(opts)).ok);
    expect(results).toEqual([true, true, true, false, false]);
    expect((await rateLimit({ ...opts, ip: ip + "x" })).ok).toBe(true);
    const blocked = await rateLimit(opts);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("resets in a new window and cleans old windows", async () => {
    const ip = "test-" + Math.random().toString(36).slice(2);
    const base = { ip, route: "extract", limit: 1, windowSeconds: 600 };
    const t0 = new Date("2026-01-01T00:00:00Z");
    expect((await rateLimit({ ...base, now: t0 })).ok).toBe(true);
    expect((await rateLimit({ ...base, now: t0 })).ok).toBe(false);
    expect((await rateLimit({ ...base, now: new Date(t0.getTime() + 600_000) })).ok).toBe(true);
    expect(await deleteOldWindows(24)).toBeGreaterThanOrEqual(2);
  });
});
