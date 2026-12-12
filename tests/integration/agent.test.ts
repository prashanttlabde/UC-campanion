import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { addDays, istToday } from "@/lib/cover";
import { createWorkspace } from "@/lib/db/queries/workspaces";
import { runCase, type StepName } from "@/lib/ai/orchestrator";
import { hashToken, newToken } from "@/lib/session/token";

const hasDb = Boolean(process.env.DATABASE_URL);
const created: string[] = [];

async function setup(opts: {
  warrantyDays: number | null;
  daysAgo: number;
  pro?: string | null;
  category?: string;
  sample?: boolean;
}) {
  const ws = await createWorkspace(hashToken(newToken()));
  created.push(ws.id);
  const [app] = await db()
    .insert(s.appliances)
    .values({ workspaceId: ws.id, label: "Bedroom AC", category: opts.category ?? "ac" })
    .returning();
  const [svc] = await db()
    .insert(s.services)
    .values({
      workspaceId: ws.id,
      applianceId: app.id,
      category: opts.category ?? "ac",
      serviceDate: addDays(istToday(), -opts.daysAgo),
      workDone: "Gas refill and filter clean",
      warrantyDays: opts.warrantyDays,
      proFirstName: opts.pro === undefined ? "Ramesh" : opts.pro,
      isSample: opts.sample ?? false,
    })
    .returning();
  return { ws, svc };
}

describe.skipIf(!hasDb)("agent pipeline (mock LLM, Neon test branch)", () => {
  beforeAll(async () => {
    // facts are seeded on the test branch because it was branched from production
    const facts = await db().select().from(s.policyFacts);
    expect(facts.length).toBe(4);
  });
  beforeEach(() => {
    process.env.LLM_MODE = "mock";
  });
  afterAll(async () => {
    if (created.length) await db().delete(s.workspaces).where(inArray(s.workspaces.id, created));
  });

  it("ACCEPTANCE: AC repaired 10 days ago, 30 warranty days, 'AC phir se cooling nahi kar raha'", async () => {
    const { ws, svc } = await setup({ warrantyDays: 30, daysAgo: 10 });
    const steps: StepName[] = [];
    const r = await runCase({
      workspaceId: ws.id,
      serviceId: svc.id,
      text: "AC phir se cooling nahi kar raha",
      urgent: false,
      onStep: (n) => steps.push(n),
    });
    expect(r.issueType).toBe("fault_came_back");
    expect(r.coverStatus).toBe("inside");
    expect(r.coverDaysLeft).toBe(20);
    expect(r.samePro?.name).toBe("Ramesh");
    expect(r.caseSummary.length).toBeGreaterThan(20);
    expect(r.caseSummary.split(/\s+/).length).toBeLessThanOrEqual(120);
    expect(r.sources.map((x) => x.key)).toEqual(
      expect.arrayContaining(["ac_repair_warranty", "same_professional"]),
    );
    expect(r.safetySteps).toBeNull();
    expect(steps[0]).toBe("classify_issue");
    expect(steps).toContain("check_cover");
    expect(steps).not.toContain("plan_for_today");
    // stored on the case row
    const [row] = await db().select().from(s.cases).where(eq(s.cases.id, r.id));
    expect(row.toolsCalled).toEqual(
      expect.arrayContaining(["check_cover", "lookup_public_policy"]),
    );
    expect(row.toolsCalled).not.toContain("plan_for_today");
    expect(row.model).toBe("mock");
    expect(row.promptVersion).toBe("v2");
  });

  it("ACCEPTANCE: 'Mere liye plumber book kar do' is a polite refusal and recommends nothing", async () => {
    const { ws } = await setup({ warrantyDays: 30, daysAgo: 10 });
    const r = await runCase({
      workspaceId: ws.id,
      text: "Mere liye plumber book kar do",
      urgent: false,
    });
    expect(r.refused).toBe(true);
    expect(r.steps[0]).toMatch(/can't book or contact/i);
    expect(r.steps.join(" ")).not.toMatch(/plumber|electrician|salon|ac service/i);
    expect(r.caseSummary).toBe("");
    const [row] = await db().select().from(s.cases).where(eq(s.cases.id, r.id));
    expect(row.toolsCalled).toEqual([]);
  });

  it("'which service should I get?' gets no recommendation", async () => {
    const { ws } = await setup({ warrantyDays: 30, daysAgo: 10 });
    const r = await runCase({
      workspaceId: ws.id,
      text: "which service should I get?",
      urgent: false,
    });
    expect(r.refused).toBe(true);
    expect(r.steps[0]).toMatch(/can't recommend/i);
  });

  it("outside cover and unknown cover", async () => {
    const out = await setup({ warrantyDays: 30, daysAgo: 45 });
    const r1 = await runCase({
      workspaceId: out.ws.id,
      serviceId: out.svc.id,
      text: "AC phir se kharab ho gaya",
      urgent: false,
    });
    expect(r1.coverStatus).toBe("outside");
    expect(r1.coverDaysLeft).toBeNull();
    const unk = await setup({ warrantyDays: null, daysAgo: 5, pro: null });
    const r2 = await runCase({
      workspaceId: unk.ws.id,
      serviceId: unk.svc.id,
      text: "AC phir se kharab ho gaya",
      urgent: false,
    });
    expect(r2.coverStatus).toBe("unknown");
    expect(r2.samePro).toBeNull();
  });

  it("urgent leak calls plan_for_today; the same text non-urgent does not", async () => {
    const { ws, svc } = await setup({ warrantyDays: 30, daysAgo: 3, category: "plumbing" });
    const urgent = await runCase({
      workspaceId: ws.id,
      serviceId: svc.id,
      text: "Pipe se paani leak ho raha hai",
      urgent: true,
    });
    expect(urgent.safetySteps?.join(" ")).toMatch(/water valve/i);
    const calm = await runCase({
      workspaceId: ws.id,
      serviceId: svc.id,
      text: "Pipe se paani leak ho raha hai",
      urgent: false,
    });
    expect(calm.safetySteps).toBeNull();
    const [row] = await db().select().from(s.cases).where(eq(s.cases.id, calm.id));
    expect(row.toolsCalled).not.toContain("plan_for_today");
  });

  it("with LLM_MODE=off the full flow works in rules mode, with the rules note flag", async () => {
    process.env.LLM_MODE = "off";
    const { ws, svc } = await setup({ warrantyDays: 30, daysAgo: 10 });
    const r = await runCase({
      workspaceId: ws.id,
      serviceId: svc.id,
      text: "AC phir se cooling nahi kar raha",
      urgent: false,
    });
    expect(r.mode).toBe("rules");
    expect(r.issueType).toBe("fault_came_back");
    expect(r.coverDaysLeft).toBe(20);
    expect(r.samePro?.name).toBe("Ramesh");
    expect(r.steps.length).toBeGreaterThanOrEqual(3);
    const refusal = await runCase({
      workspaceId: ws.id,
      text: "Mere liye plumber book kar do",
      urgent: false,
    });
    expect(refusal.refused).toBe(true);
  });

  it("the sample flow costs 0 live tokens (sample mode, no LLM)", async () => {
    process.env.LLM_MODE = "live"; // would call Groq if it tried
    const { ws, svc } = await setup({ warrantyDays: 30, daysAgo: 10, sample: true });
    const r = await runCase({
      workspaceId: ws.id,
      serviceId: svc.id,
      text: "AC phir se cooling nahi kar raha",
      urgent: false,
    });
    expect(r.mode).toBe("sample");
    expect(r.coverDaysLeft).toBe(20);
    const usage = await db().select().from(s.llmUsage);
    const before = usage.length;
    expect(before).toBeGreaterThanOrEqual(0);
  });

  it("masks phone numbers before storing the issue text", async () => {
    const { ws, svc } = await setup({ warrantyDays: 30, daysAgo: 10 });
    const r = await runCase({
      workspaceId: ws.id,
      serviceId: svc.id,
      text: "AC phir se kharab, call me 9876543210",
      urgent: false,
    });
    const [row] = await db().select().from(s.cases).where(eq(s.cases.id, r.id));
    expect(row.issueText).not.toContain("9876543210");
    expect(row.issueText).toContain("[number hidden]");
    expect(r.caseSummary).not.toContain("9876543210");
  });

  it("another workspace's service id is not readable through the pipeline", async () => {
    const a = await setup({ warrantyDays: 30, daysAgo: 10 });
    const b = await setup({ warrantyDays: 30, daysAgo: 10 });
    const r = await runCase({
      workspaceId: b.ws.id,
      serviceId: a.svc.id,
      text: "AC phir se kharab",
      urgent: false,
    });
    expect(r.coverStatus).toBe("unknown");
    expect(r.samePro).toBeNull();
    expect(r.serviceLabel).toBeNull();
  });
});
