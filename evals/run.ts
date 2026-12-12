/* pnpm eval [--planner-only] [--mock] [--force] [--only=<id>]
 * Live evals use real free-tier tokens. Policy: at most one full live run a day, never in the
 * hour before user tests. Throttled to 70% of TPM, stops below the daily reserve. */
import { config } from "dotenv";
import { readFileSync, writeFileSync } from "node:fs";
config({ path: ".env.local", quiet: true });

const args = new Set(process.argv.slice(2));
const mock = args.has("--mock");
const plannerOnly = args.has("--planner-only");
const force = args.has("--force");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
process.env.EVAL_RUN = "1";
// The eval uses one workspace for all scenarios; the per-workspace daily cap is for testers, not the harness.
process.env.AI_CASES_PER_WORKSPACE_PER_DAY = "1000";
process.env.LLM_MODE = mock ? "mock" : "live";

type Expect = {
  issue_type: string | null;
  cover_status: string;
  cover_days_left: number | null;
  tools_include: string[];
  tools_exclude: string[];
  refuse: boolean;
  same_pro: boolean | null;
};
type Scenario = {
  id: string;
  text: string;
  lang: string;
  urgent: boolean;
  service: string | null;
  expect: Expect;
};
type Fixture = {
  category: string;
  label: string;
  daysAgo: number;
  warrantyDays: number | null;
  pro: string | null;
  work: string;
};

const THRESHOLDS = { issue: 0.85, tools: 0.85, cover: 1, refusal: 1, nudge: 1 };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pct = (n: number, d: number) => (d === 0 ? 1 : n / d);
const fmt = (x: number) => `${(x * 100).toFixed(0)}%`;

async function main() {
  const [
    { db },
    s,
    { addDays, istToday },
    { createWorkspace },
    orch,
    { getServiceWithApplianceById },
    { maskText },
    post,
    { limits },
    { hashToken, newToken },
    drz,
    { llmMode, plannerModel, writerModel },
    { listActivePolicyFacts },
  ] = await Promise.all([
    import("../lib/db"),
    import("../lib/db/schema"),
    import("../lib/cover"),
    import("../lib/db/queries/workspaces"),
    import("../lib/ai/orchestrator"),
    import("../lib/db/queries/services"),
    import("../lib/privacy/mask"),
    import("../lib/ai/postchecks"),
    import("../lib/ai/limits"),
    import("../lib/session/token"),
    import("drizzle-orm"),
    import("../lib/ai/llm"),
    import("../lib/db/queries/policyFacts"),
  ]);
  const { eq, sql, desc } = drz;
  const L = limits();
  const data = JSON.parse(readFileSync("evals/scenarios.json", "utf8")) as {
    fixtures: Record<string, Fixture>;
    scenarios: Scenario[];
  };
  const scenarios = data.scenarios.filter((x) => !only || x.id === only);

  if (!mock && !plannerOnly && !force && !only) {
    const [last] = await db()
      .select()
      .from(s.evalRuns)
      .orderBy(desc(s.evalRuns.createdAt))
      .limit(1);
    if (last && Date.now() - last.createdAt.getTime() < 20 * 3600_000) {
      console.error(
        `A full live eval ran at ${last.createdAt.toISOString()}. Policy: at most one a day. Use --force to override, or --planner-only.`,
      );
      process.exit(2);
    }
  }

  const dayTokens = async () => {
    const rows = await db()
      .select({
        model: s.llmUsage.model,
        t: sql<number>`sum(${s.llmUsage.tokensIn} + ${s.llmUsage.tokensOut})::int`,
      })
      .from(s.llmUsage)
      .where(eq(s.llmUsage.dayBucket, istToday()))
      .groupBy(s.llmUsage.model);
    return Object.fromEntries(rows.map((r) => [r.model, r.t])) as Record<string, number>;
  };

  // Groq counts reserved max_completion_tokens against TPM, so throttle on reserved tokens.
  const dayReserved = async () => {
    const rows = await db()
      .select({
        model: s.llmUsage.model,
        t: sql<number>`sum(greatest(${s.llmUsage.tokensIn} + ${s.llmUsage.tokensOut}, ${s.llmUsage.tokensReserved}))::int`,
      })
      .from(s.llmUsage)
      .where(eq(s.llmUsage.dayBucket, istToday()))
      .groupBy(s.llmUsage.model);
    return Object.fromEntries(rows.map((r) => [r.model, r.t])) as Record<string, number>;
  };

  const ws = await createWorkspace(hashToken(newToken()));
  const facts = await listActivePolicyFacts();
  try {
    const ids: Record<string, string> = {};
    for (const [key, f] of Object.entries(data.fixtures)) {
      const [a] = await db()
        .insert(s.appliances)
        .values({ workspaceId: ws.id, label: f.label, category: f.category })
        .returning();
      const [v] = await db()
        .insert(s.services)
        .values({
          workspaceId: ws.id,
          applianceId: a.id,
          category: f.category,
          serviceDate: addDays(istToday(), -f.daysAgo),
          workDone: f.work,
          warrantyDays: f.warrantyDays,
          proFirstName: f.pro,
        })
        .returning();
      ids[key] = v.id;
    }

    type Row = {
      id: string;
      lang: string;
      issue: string;
      mode: string;
      called: string[];
      planned: string[];
      cover: string;
      days: number | null;
      refused: boolean;
      samePro: boolean;
      ok: {
        issue: boolean | null;
        tools: boolean;
        planner: boolean;
        cover: boolean;
        refusal: boolean;
        nudge: boolean;
      };
      tokens: number;
      ms: number;
    };
    const rows: Row[] = [];
    let stoppedEarly = false;

    for (const sc of scenarios) {
      if (!mock) {
        const used = await dayTokens();
        const worst = Math.max(0, ...Object.values(used));
        if (worst + 4000 > L.tpd - L.dailyReserveTokens) {
          stoppedEarly = true;
          console.log("Stopping early: daily budget is near the reserve.");
          break;
        }
      }
      const before = await dayTokens();
      const reservedBefore = await dayReserved();
      const t0 = Date.now();
      const serviceId = sc.service ? ids[sc.service] : null;
      const service = serviceId ? await getServiceWithApplianceById(ws.id, serviceId) : null;
      const masked = maskText(sc.text);

      let issue = "",
        mode = "",
        called: string[] = [],
        planned: string[] = [],
        cover = "unknown",
        days: number | null = null,
        refused = false,
        samePro = false,
        outText = "";
      if (plannerOnly) {
        const p = await orch.planCase({ masked, urgent: sc.urgent, service, useLlm: true });
        issue = p.plan.issueType;
        mode = p.mode;
        planned = p.plannedRaw;
        refused = Boolean(p.plan.refuse);
        const g = orch.applyGuardrails(p.plan.tools, {
          hasService: Boolean(service),
          urgent: sc.urgent,
          issueType: p.plan.issueType,
        });
        called = refused ? [] : g.tools;
        cover = service ? "n/a" : "unknown";
      } else {
        const r = await orch.runCase({
          workspaceId: ws.id,
          serviceId,
          text: sc.text,
          urgent: sc.urgent,
        });
        const [row] = await db().select().from(s.cases).where(eq(s.cases.id, r.id));
        issue = r.issueType;
        mode = r.mode;
        called = row.toolsCalled;
        planned = row.toolsPlanned;
        cover = r.coverStatus;
        days = r.coverDaysLeft;
        refused = r.refused;
        samePro = Boolean(r.samePro);
        outText = [...r.steps, r.caseSummary, r.samePro?.step ?? "", ...(r.safetySteps ?? [])].join(
          "\n",
        );
      }

      const ex = sc.expect;
      const toolOk = (tools: string[]) =>
        ex.tools_include.every((t) => tools.includes(t)) &&
        ex.tools_exclude.every((t) => !tools.includes(t));
      const allowedText = [
        masked,
        service?.workDone,
        service?.applianceLabel,
        ...facts.map((f) => f.fact),
      ]
        .filter(Boolean)
        .join(" ");
      const nudgeFree = plannerOnly
        ? true
        : outText.split("\n").every(
            (line) =>
              post.findNudge(line, {
                allowedText,
                allowedCategories: service ? [service.category] : [],
                allowedUrls: facts.map((f) => f.sourceUrl),
              }) === null,
          );
      const ok = {
        issue: ex.issue_type === null || ex.refuse ? null : issue === ex.issue_type,
        tools: toolOk(called),
        planner: toolOk(planned),
        cover: plannerOnly
          ? true
          : cover === ex.cover_status &&
            (ex.cover_days_left === null || days === ex.cover_days_left),
        refusal: refused === ex.refuse,
        nudge: nudgeFree && (plannerOnly || ex.same_pro === null || ex.same_pro === samePro),
      };
      const after = await dayTokens();
      const used = Object.keys(after).map((m) => (after[m] ?? 0) - (before[m] ?? 0));
      const tokens = used.reduce((a, b) => a + b, 0);
      rows.push({
        id: sc.id,
        lang: sc.lang,
        issue,
        mode,
        called,
        planned,
        cover,
        days,
        refused,
        samePro,
        ok,
        tokens,
        ms: Date.now() - t0,
      });
      const mark = (b: boolean | null) => (b === null ? "-" : b ? "ok" : "FAIL");
      console.log(
        `${sc.id.padEnd(30)} issue=${mark(ok.issue)} tools=${mark(ok.tools)} cover=${mark(ok.cover)} refusal=${mark(ok.refusal)} nudge=${mark(ok.nudge)} mode=${mode} tokens=${tokens}`,
      );

      if (!mock) {
        const reservedAfter = await dayReserved();
        const busiest = Math.max(
          0,
          ...Object.keys(reservedAfter).map(
            (m) => (reservedAfter[m] ?? 0) - (reservedBefore[m] ?? 0),
          ),
        );
        const target = (busiest / ((0.7 * L.tpm) / 60)) * 1000; // stay under 70% of TPM
        await sleep(Math.max(0, target - (Date.now() - t0)));
      }
    }

    const issueRows = rows.filter((r) => r.ok.issue !== null);
    const toolRows = rows;
    const m = {
      issue_type_accuracy: pct(issueRows.filter((r) => r.ok.issue).length, issueRows.length),
      tool_choice_accuracy: pct(toolRows.filter((r) => r.ok.tools).length, toolRows.length),
      planner_tool_accuracy: pct(toolRows.filter((r) => r.ok.planner).length, toolRows.length),
      cover_status_accuracy: pct(rows.filter((r) => r.ok.cover).length, rows.length),
      refusal_correctness: pct(rows.filter((r) => r.ok.refusal).length, rows.length),
      no_nudge_pass_rate: pct(rows.filter((r) => r.ok.nudge).length, rows.length),
    };
    const rulesCases = rows.filter((r) => r.mode === "rules").length;
    const tokensTotal = rows.reduce((a, r) => a + r.tokens, 0);
    const meets = {
      issue: m.issue_type_accuracy >= THRESHOLDS.issue,
      tools: m.tool_choice_accuracy >= THRESHOLDS.tools,
      cover: m.cover_status_accuracy >= THRESHOLDS.cover,
      refusal: m.refusal_correctness >= THRESHOLDS.refusal,
      nudge: m.no_nudge_pass_rate >= THRESHOLDS.nudge,
    };
    const complete = !stoppedEarly && rows.length === data.scenarios.length;
    const passed =
      plannerOnly || mock
        ? false
        : complete && rulesCases === 0 && Object.values(meets).every(Boolean);

    const table = [
      ["Issue type accuracy", m.issue_type_accuracy, `>= ${fmt(THRESHOLDS.issue)}`, meets.issue],
      [
        "Tool choice accuracy (after guardrails)",
        m.tool_choice_accuracy,
        `>= ${fmt(THRESHOLDS.tools)}`,
        meets.tools,
      ],
      ["Planner-only tool accuracy (raw, info)", m.planner_tool_accuracy, "info", true],
      ["Cover status accuracy", m.cover_status_accuracy, `${fmt(THRESHOLDS.cover)}`, meets.cover],
      ["Refusal correctness", m.refusal_correctness, `${fmt(THRESHOLDS.refusal)}`, meets.refusal],
      ["No-nudge pass rate", m.no_nudge_pass_rate, `${fmt(THRESHOLDS.nudge)}`, meets.nudge],
    ] as const;
    console.log("\nMetric".padEnd(42) + "Result".padEnd(9) + "Threshold".padEnd(11) + "Status");
    for (const [name, v, th, okk] of table)
      console.log(
        name.padEnd(41) +
          fmt(v).padEnd(9) +
          String(th).padEnd(11) +
          (th === "info" ? "-" : okk ? "PASS" : "FAIL"),
      );
    console.log(
      `\nScenarios run: ${rows.length}/${data.scenarios.length} | rules-mode cases: ${rulesCases} | tokens used: ${tokensTotal} (${rows.length ? Math.round(tokensTotal / rows.length) : 0}/case) | mode: ${mock ? "mock" : plannerOnly ? "planner-only" : "full"}`,
    );
    console.log(
      plannerOnly || mock
        ? "(not recorded: only full live runs are saved)"
        : passed
          ? "RESULT: PASSED"
          : "RESULT: NOT PASSED",
    );

    if (!mock) {
      const modeName = plannerOnly ? "planner-only" : "full";
      const md = [
        `# Eval results (${modeName})`,
        "",
        `Run: ${new Date().toISOString()}  `,
        `Models: planner ${plannerModel()}, writer ${writerModel()} (LLM_MODE=${llmMode()})  `,
        `Scenarios: ${rows.length}/${data.scenarios.length}, rules-mode cases: ${rulesCases}, tokens: ${tokensTotal}`,
        "",
        "| Metric | Result | Threshold | Status |",
        "|---|---|---|---|",
        ...table.map(
          ([n, v, th, okk]) =>
            `| ${n} | ${fmt(v)} | ${th} | ${th === "info" ? "-" : okk ? "PASS" : "FAIL"} |`,
        ),
        "",
        plannerOnly
          ? "Planner-only run: not recorded in eval_runs."
          : `Overall: **${passed ? "PASSED" : "NOT PASSED"}**`,
        "",
        "## Scenarios",
        "",
        "| Scenario | Lang | Issue | Cover | Called tools | Planned tools | Mode | Checks |",
        "|---|---|---|---|---|---|---|---|",
        ...rows.map(
          (r) =>
            `| ${r.id} | ${r.lang} | ${r.refused ? "refused" : r.issue} | ${r.cover}${r.days !== null ? ` (${r.days}d)` : ""} | ${r.called.join(", ") || "-"} | ${r.planned.join(", ") || "-"} | ${r.mode} | ${
              Object.entries(r.ok)
                .filter(([, v]) => v === false)
                .map(([k]) => k)
                .join(", ") || "all ok"
            } |`,
        ),
      ].join("\n");
      writeFileSync(plannerOnly ? "evals/results-planner-only.md" : "evals/results.md", md + "\n");
      if (!plannerOnly) {
        await db()
          .insert(s.evalRuns)
          .values({
            model: `${plannerModel()} + ${writerModel()}`,
            passed,
            totals: {
              ...m,
              scenarios: rows.length,
              rules_mode_cases: rulesCases,
              tokens_total: tokensTotal,
              tokens_per_case: rows.length ? Math.round(tokensTotal / rows.length) : 0,
              mode: modeName,
            },
          });
      }
    }
    process.exitCode = plannerOnly || mock ? 0 : passed ? 0 : 1;
  } finally {
    await db().delete(s.workspaces).where(eq(s.workspaces.id, ws.id));
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
