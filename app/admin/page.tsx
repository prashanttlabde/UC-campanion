import { isAdmin } from "@/lib/admin";
import { loadMetrics, type Metrics } from "@/lib/db/queries/metrics";
import { limits } from "@/lib/ai/limits";
import { ISSUE_LABELS, type IssueType } from "@/lib/validation/enums";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin · Cover Companion", robots: { index: false } };

const pct = (a: number, b: number) =>
  b === 0 ? "n/a" : `${Math.round((a / b) * 100)}% (${a}/${b})`;

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-card border border-line bg-card p-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
function Rows({ rows }: { rows: Array<[string, React.ReactNode]> }) {
  if (!rows.length) return <p className="text-sm text-muted">No data yet.</p>;
  return (
    <dl className="divide-y divide-line text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 py-1.5">
          <dt>{k}</dt>
          <dd className="font-semibold text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Dist({ m, phase }: { m: Metrics; phase: string }) {
  const rows = m.confidence.filter((r) => r.name === phase);
  const knows = ["yes", "no", "not_sure"].map(
    (k) =>
      [
        `Knows cover: ${k}`,
        String(rows.filter((r) => r.knows === k).reduce((a, r) => a + r.n, 0)),
      ] as [string, string],
  );
  const likely = [1, 2, 3, 4, 5].map(
    (n) =>
      [
        `Likelihood ${n}`,
        String(rows.filter((r) => r.likelihood === String(n)).reduce((a, r) => a + r.n, 0)),
      ] as [string, string],
  );
  return <Rows rows={[...knows, ...likely]} />;
}

export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!(await isAdmin())) {
    const { error } = await searchParams;
    return (
      <main className="mx-auto max-w-sm space-y-4 p-6">
        <h1 className="text-2xl font-bold">Admin</h1>
        <form method="post" action="/admin/enter" className="space-y-3">
          <label htmlFor="token" className="block text-base font-semibold text-ink">
            Admin token
          </label>
          <input
            id="token"
            name="token"
            type="password"
            autoComplete="off"
            required
            className="block min-h-11 w-full rounded-card border border-line bg-white px-3 text-base"
          />
          {error ? (
            <p role="alert" className="text-sm font-semibold text-attention">
              That token didn&apos;t work.
            </p>
          ) : null}
          <button
            type="submit"
            className="min-h-11 rounded-card bg-primary px-4 font-semibold text-white"
          >
            Open
          </button>
        </form>
      </main>
    );
  }

  const m = await loadMetrics();
  const L = limits();
  const fbTotal = m.fbRows.reduce((a, r) => a + r.total, 0);
  const fbYes = m.fbRows.reduce((a, r) => a + r.yes, 0);
  const t = m.tools;
  const usageRows = m.usage.map((u) => {
    const tokens = u.tin + u.tout;
    return [
      u.model,
      `${tokens.toLocaleString()} / ${L.tpd.toLocaleString()} tokens · ${u.req} / ${L.rpd} requests`,
    ] as [string, string];
  });
  const todayLlm = m.modesToday.find((x) => x.mode === "llm")?.n ?? 0;
  const todayTokens = m.usage.reduce((a, u) => a + u.tin + u.tout, 0);
  const caseTotal = m.caseModes.llm + m.caseModes.rules + m.caseModes.sample;
  const evalTotals = m.latestEval?.totals ?? null;

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <h1 className="text-2xl font-bold">Admin metrics</h1>
      <p className="text-sm text-muted">
        Read-only aggregates. No free text is shown, ever. IST day: {m.today}.
      </p>

      <Card title="Overview">
        <Rows
          rows={[
            ["Workspaces", m.counts.workspaces],
            ["Services logged (excluding samples)", m.counts.services],
            ["Sample services", m.counts.samples],
            ["Cases", m.counts.cases],
          ]}
        />
      </Card>

      <Card title="Cases by issue type">
        <Rows
          rows={m.byIssue.map((r) => [
            ISSUE_LABELS[r.issue_type as IssueType] ?? r.issue_type,
            r.n,
          ])}
        />
      </Card>

      <Card title="Feedback: was this the right next step?">
        <Rows
          rows={[
            ["Overall yes-rate", pct(fbYes, fbTotal)],
            ...m.fbRows.map((r): [string, string] => [
              ISSUE_LABELS[r.issue_type as IssueType] ?? r.issue_type,
              pct(r.yes, r.total),
            ]),
          ]}
        />
      </Card>

      <Card title="Tool choice (cases that weren't refusals)">
        <Rows
          rows={[
            ["check_cover ran when a service was linked", pct(t.cover_ran, t.with_service)],
            ["lookup_public_policy ran for fault or damage", pct(t.policy_ran, t.policy_cases)],
            ["plan_for_today ran when urgent", pct(t.urgent_plan, t.urgent)],
            ["plan_for_today ran when NOT urgent (target 0)", `${t.calm_plan} of ${t.calm}`],
            ["Cases where code overrode the planner", pct(t.overridden, t.non_refused)],
            ...m.overrides.map((o): [string, string] => [`  override: ${o.o}`, String(o.n)]),
          ]}
        />
      </Card>

      <Card title="Cover and resolution">
        <Rows
          rows={[
            ["Fault-came-back cases inside cover", pct(m.fault.inside, m.fault.total)],
            ...m.resolution.map((r): [string, string] => [
              `Resolved: ${r.resolved}`,
              `${r.n} · avg ${r.days ?? "n/a"} days`,
            ]),
          ]}
        />
      </Card>

      <Card title="Confidence before → after">
        <p className="text-sm font-semibold">Before</p>
        <Dist m={m} phase="confidence_before" />
        <p className="text-sm font-semibold">After</p>
        <Dist m={m} phase="confidence_after" />
        <Rows
          rows={[
            ["Testers with both answers", m.paired?.pairs ?? 0],
            ["Average shift in likelihood (after minus before)", m.paired?.shift ?? "n/a"],
          ]}
        />
      </Card>

      <Card title="Safety">
        <Rows rows={[["nudge_blocked (target 0)", m.nudge.n]]} />
      </Card>

      <Card title="Free-tier usage (today)">
        <Rows
          rows={[
            ...usageRows,
            ["Cases in rules mode (all time)", pct(m.caseModes.rules, caseTotal)],
            ["Cases in sample mode (0 tokens)", pct(m.caseModes.sample, caseTotal)],
            [
              "Average tokens per AI case today",
              todayLlm ? Math.round(todayTokens / todayLlm).toLocaleString() : "n/a",
            ],
            ["Daily reserve kept back per model", L.dailyReserveTokens.toLocaleString()],
          ]}
        />
      </Card>

      <Card title="Latest eval run">
        {m.latestEval && evalTotals ? (
          <Rows
            rows={[
              [
                "When",
                new Date(m.latestEval.created_at).toISOString().slice(0, 16).replace("T", " ") +
                  " UTC",
              ],
              ["Model", m.latestEval.model],
              ["Passed", m.latestEval.passed ? "Yes" : "No"],
              ...Object.entries(evalTotals).map(([k, v]): [string, string] => [
                k,
                typeof v === "number" ? String(v) : JSON.stringify(v),
              ]),
            ]}
          />
        ) : (
          <p className="text-sm text-muted">No eval run yet.</p>
        )}
      </Card>

      <Card title="Event counts">
        <Rows rows={m.funnel.map((f): [string, number] => [f.name, f.n])} />
      </Card>
    </main>
  );
}
