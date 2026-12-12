import { afterAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { createWorkspace } from "@/lib/db/queries/workspaces";
import { loadMetrics } from "@/lib/db/queries/metrics";
import { GET as cleanup } from "@/app/api/cron/cleanup/route";
import { tokenMatches } from "@/lib/admin";
import { hashToken, newToken } from "@/lib/session/token";

const hasDb = Boolean(process.env.DATABASE_URL);
const created: string[] = [];

describe("admin token", () => {
  it("matches only the configured token", () => {
    const prev = process.env.ADMIN_TOKEN;
    process.env.ADMIN_TOKEN = "a-very-long-random-admin-token-123456";
    expect(tokenMatches("a-very-long-random-admin-token-123456")).toBe(true);
    expect(tokenMatches("wrong")).toBe(false);
    expect(tokenMatches("")).toBe(false);
    expect(tokenMatches(null)).toBe(false);
    process.env.ADMIN_TOKEN = "short";
    expect(tokenMatches("short")).toBe(false); // too weak to be accepted
    delete process.env.ADMIN_TOKEN;
    expect(tokenMatches("anything")).toBe(false);
    process.env.ADMIN_TOKEN = prev;
  });
});

describe.skipIf(!hasDb)("admin metrics and cron (Neon test branch)", () => {
  afterAll(async () => {
    if (created.length) await db().delete(s.workspaces).where(inArray(s.workspaces.id, created));
  });

  it("metrics return aggregates and never any free text", async () => {
    const ws = await createWorkspace(hashToken(newToken()));
    created.push(ws.id);
    const SECRET = "ZZ-FREE-TEXT-MARKER-should-never-appear";
    const [app] = await db()
      .insert(s.appliances)
      .values({ workspaceId: ws.id, label: SECRET, category: "ac" })
      .returning();
    await db()
      .insert(s.homeNotes)
      .values({ workspaceId: ws.id, applianceId: app.id, body: SECRET });
    await db()
      .insert(s.cases)
      .values({
        workspaceId: ws.id,
        issueText: SECRET,
        issueType: "fault_came_back",
        coverStatus: "inside",
        coverDaysLeft: 5,
        nextSteps: { steps: [SECRET] },
        caseSummary: SECRET,
        sources: [],
        model: "m",
        latencyMs: 1,
        toolsCalled: ["check_cover"],
        toolOverrides: ["force_check_cover"],
        mode: "llm",
      });
    const m = await loadMetrics();
    expect(JSON.stringify(m)).not.toContain(SECRET);
    expect(m.counts.cases).toBeGreaterThanOrEqual(1);
    expect(m.byIssue.find((r) => r.issue_type === "fault_came_back")?.n).toBeGreaterThanOrEqual(1);
    expect(m.overrides.find((o) => o.o === "force_check_cover")?.n).toBeGreaterThanOrEqual(1);
  });

  it("cron cleanup requires the bearer secret", async () => {
    process.env.CRON_SECRET = "cron-secret-for-tests-0123456789";
    const bad = await cleanup(new Request("http://x/api/cron/cleanup"));
    expect(bad.status).toBe(401);
    const wrong = await cleanup(
      new Request("http://x/api/cron/cleanup", { headers: { authorization: "Bearer nope" } }),
    );
    expect(wrong.status).toBe(401);
    const good = await cleanup(
      new Request("http://x/api/cron/cleanup", {
        headers: { authorization: "Bearer cron-secret-for-tests-0123456789" },
      }),
    );
    expect(good.status).toBe(200);
    const body = (await good.json()) as { ok: boolean; data: { workspacesDeleted: number } };
    expect(body.ok).toBe(true);
    expect(body.data.workspacesDeleted).toBeGreaterThanOrEqual(0);
  });
});
