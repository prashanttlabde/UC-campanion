/* Manual live check against Groq (uses real free-tier tokens). Runs on the test DB branch. */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", override: true, quiet: true });
process.env.LLM_MODE = "live";

async function main() {
  const [{ db }, s, { addDays, istToday }, { createWorkspace }, { runCase }, { extractDraft }, { hashToken, newToken }, { eq, sql }] = await Promise.all([
    import("../lib/db"), import("../lib/db/schema"), import("../lib/cover"), import("../lib/db/queries/workspaces"),
    import("../lib/ai/orchestrator"), import("../lib/ai/extract"), import("../lib/session/token"), import("drizzle-orm"),
  ]);
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const ws = await createWorkspace(hashToken(newToken()));
  const mk = async (category: string, label: string, daysAgo: number, warranty: number | null, pro: string | null) => {
    const [a] = await db().insert(s.appliances).values({ workspaceId: ws.id, label, category }).returning();
    const [v] = await db().insert(s.services).values({ workspaceId: ws.id, applianceId: a.id, category, serviceDate: addDays(istToday(), -daysAgo), workDone: "Gas refill and filter clean", warrantyDays: warranty, proFirstName: pro }).returning();
    return v.id;
  };
  const ac = await mk("ac", "Bedroom AC", 10, 30, "Ramesh");
  const pl = await mk("plumbing", "Kitchen sink", 5, 15, null);

  const totals = async () => {
    const rows = await db().select({ model: s.llmUsage.model, tin: sql<number>`sum(${s.llmUsage.tokensIn})::int`, tout: sql<number>`sum(${s.llmUsage.tokensOut})::int`, req: sql<number>`sum(${s.llmUsage.requests})::int` }).from(s.llmUsage).where(eq(s.llmUsage.dayBucket, istToday())).groupBy(s.llmUsage.model);
    return Object.fromEntries(rows.map((r) => [r.model, r]));
  };

  const cases: Array<[string, string | null, string, boolean]> = [
    ["fault again (Hinglish)", ac, "AC phir se cooling nahi kar raha, same problem as last time", false],
    ["no-show (Hinglish)", pl, "technician nahi aaya, maine din bhar wait kiya", false],
    ["damage", pl, "They broke a tile near the sink while working", false],
    ["urgent leak", pl, "Pipe se paani leak ho raha hai abhi, floor pe paani bhar gaya", true],
    ["price question", ac, "Charged extra for a part that was not in the booking", false],
  ];
  cases.length = Math.min(cases.length, Number(process.env.LIVE_N ?? 5));
  let sumCase = 0, maxReq = 0;
  for (const [name, svc, text, urgent] of cases) {
    const before = await totals();
    const t = Date.now();
    const r = await runCase({ workspaceId: ws.id, serviceId: svc, text, urgent });
    const after = await totals();
    const [row] = await db().select().from(s.cases).where(eq(s.cases.id, r.id));
    const d = (m: string) => ({ in: (after[m]?.tin ?? 0) - (before[m]?.tin ?? 0), out: (after[m]?.tout ?? 0) - (before[m]?.tout ?? 0), req: (after[m]?.req ?? 0) - (before[m]?.req ?? 0) });
    const per = Object.keys(after).map((m) => ({ m, ...d(m) })).filter((x) => x.req > 0);
    const total = per.reduce((a, x) => a + x.in + x.out, 0);
    sumCase += total;
    maxReq = Math.max(maxReq, ...per.map((x) => (x.in + x.out) / x.req));
    console.log(`\n[${name}] mode=${r.mode} model=${row.model} issue=${r.issueType} cover=${r.coverStatus}/${r.coverDaysLeft} ${Date.now() - t}ms`);
    console.log("  planned:", row.toolsPlanned.join(","), "| called:", row.toolsCalled.join(","), "| overrides:", row.toolOverrides.join(",") || "-");
    console.log("  tokens:", per.map((x) => `${x.m} in=${x.in} out=${x.out} (${x.req} req)`).join(" ; "), `=> ${total}`);
    console.log("  steps:", r.steps.length, "samePro:", Boolean(r.samePro), "| summary words:", r.caseSummary.split(/\s+/).length);
    console.log("  summary:", r.caseSummary);
    await sleep(14_000);
  }
  console.log(`\nAVG tokens per case: ${Math.round(sumCase / cases.length)} ; largest avg request: ${Math.round(maxReq)}`);

  const pastes = (process.env.LIVE_N ? [] : [
    "Your AC repair is confirmed for 02/12/2026. Work: gas refill and filter clean. 30 days warranty on repairs. Paid Rs. 1,200. Call 9876543210",
    "Thank you for booking. The technician completed the plumbing work on 3 Dec 2026: replaced tap washer and checked the pipe fitting. Please rate us.",
    "RO service done yesterday. Filter replaced and membrane cleaned. Guarantee on parts: 6 months.",
  ]) as string[];
  let ext = 0;
  for (const p of pastes) {
    const before = await totals();
    const r = await extractDraft(p, { allowLlm: true });
    const after = await totals();
    const tok = Object.keys(after).reduce((a, m) => a + (after[m].tin - (before[m]?.tin ?? 0)) + (after[m].tout - (before[m]?.tout ?? 0)), 0);
    ext += tok;
    console.log("\n[extract]", r.mode, JSON.stringify(r.draft), "tokens:", tok);
    await sleep(5_000);
  }
  if (pastes.length) console.log(`AVG tokens per extraction: ${Math.round(ext / pastes.length)}`);
  await db().delete(s.workspaces).where(eq(s.workspaces.id, ws.id));
}
main().catch((e) => { console.error(e); process.exit(1); });
