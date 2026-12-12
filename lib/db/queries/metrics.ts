import "server-only";
import { sql } from "drizzle-orm";
import { db } from "../index";
import { istToday } from "@/lib/cover";

/**
 * Read-only aggregates for /admin. Every query returns counts, rates or
 * enum-keyed groups. No free text (issue text, summaries, notes) is ever selected.
 */
async function q<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  const res = await db().execute(query);
  return res.rows as T[];
}
const NOT_REFUSED = sql`not coalesce((next_steps->>'refused')::boolean, false)`;

export type Metrics = Awaited<ReturnType<typeof loadMetrics>>;

export async function loadMetrics() {
  const today = istToday();
  const [counts] = await q<{
    workspaces: number;
    services: number;
    samples: number;
    cases: number;
  }>(sql`
    select (select count(*)::int from workspaces) as workspaces,
           (select count(*)::int from services where not is_sample) as services,
           (select count(*)::int from services where is_sample) as samples,
           (select count(*)::int from cases) as cases`);

  const byIssue = await q<{ issue_type: string; n: number }>(sql`
    select issue_type, count(*)::int as n from cases group by issue_type order by n desc`);

  const fbRows = await q<{ issue_type: string; total: number; yes: number }>(sql`
    select c.issue_type, count(*)::int as total, count(*) filter (where f.right_next_step)::int as yes
    from feedback f join cases c on c.id = f.case_id group by c.issue_type`);

  const [tools] = await q<{
    with_service: number;
    cover_ran: number;
    policy_cases: number;
    policy_ran: number;
    urgent: number;
    urgent_plan: number;
    calm: number;
    calm_plan: number;
    non_refused: number;
    overridden: number;
  }>(sql`
    select
      count(*) filter (where service_id is not null)::int as with_service,
      count(*) filter (where service_id is not null and 'check_cover' = any(tools_called))::int as cover_ran,
      count(*) filter (where issue_type in ('fault_came_back','damage'))::int as policy_cases,
      count(*) filter (where issue_type in ('fault_came_back','damage') and 'lookup_public_policy' = any(tools_called))::int as policy_ran,
      count(*) filter (where urgent)::int as urgent,
      count(*) filter (where urgent and 'plan_for_today' = any(tools_called))::int as urgent_plan,
      count(*) filter (where not urgent)::int as calm,
      count(*) filter (where not urgent and 'plan_for_today' = any(tools_called))::int as calm_plan,
      count(*)::int as non_refused,
      count(*) filter (where cardinality(tool_overrides) > 0)::int as overridden
    from cases where ${NOT_REFUSED}`);

  const overrides = await q<{ o: string; n: number }>(sql`
    select o, count(*)::int as n from cases, unnest(tool_overrides) as o group by o order by n desc`);

  const [fault] = await q<{ total: number; inside: number }>(sql`
    select count(*)::int as total, count(*) filter (where cover_status = 'inside')::int as inside
    from cases where issue_type = 'fault_came_back' and ${NOT_REFUSED}`);

  const resolution = await q<{ resolved: string; n: number; days: number | null }>(sql`
    select resolved::text as resolved, count(*)::int as n,
           round(avg(extract(epoch from (resolved_at - created_at)) / 86400)::numeric, 1)::float as days
    from cases where resolved is not null group by resolved`);

  const confidence = await q<{
    name: string;
    knows: string | null;
    likelihood: string | null;
    n: number;
  }>(sql`
    select name::text as name, props->>'knows_cover' as knows, props->>'likelihood' as likelihood, count(*)::int as n
    from events where name in ('confidence_before','confidence_after') group by 1,2,3`);

  const [paired] = await q<{ pairs: number; shift: number | null }>(sql`
    select count(*)::int as pairs,
           round(avg((a.props->>'likelihood')::int - (b.props->>'likelihood')::int)::numeric, 2)::float as shift
    from events b join events a on a.workspace_id = b.workspace_id
    where b.name = 'confidence_before' and a.name = 'confidence_after' and b.workspace_id is not null`);

  const [nudge] = await q<{ n: number }>(sql`
    select coalesce(sum((props->>'count')::int), 0)::int as n from events where name = 'nudge_blocked'`);

  const funnel = await q<{ name: string; n: number }>(sql`
    select name::text as name, count(*)::int as n from events group by name order by n desc`);

  const [latestEval] = await q<{
    created_at: string;
    model: string;
    totals: Record<string, unknown>;
    passed: boolean;
  }>(sql`
    select created_at, model, totals, passed from eval_runs order by created_at desc limit 1`);

  const usage = await q<{ model: string; tin: number; tout: number; req: number }>(sql`
    select model, sum(tokens_in)::int as tin, sum(tokens_out)::int as tout, sum(requests)::int as req
    from llm_usage where day_bucket = ${today} group by model`);

  const modesToday = await q<{ mode: string; n: number }>(sql`
    select mode, count(*)::int as n from cases
    where (created_at at time zone 'Asia/Kolkata')::date = ${today}::date group by mode`);

  const [caseModes] = await q<{ llm: number; rules: number; sample: number }>(sql`
    select count(*) filter (where mode = 'llm')::int as llm,
           count(*) filter (where mode = 'rules')::int as rules,
           count(*) filter (where mode = 'sample')::int as sample from cases`);

  return {
    today,
    counts,
    byIssue,
    fbRows,
    tools,
    overrides,
    fault,
    resolution,
    confidence,
    paired,
    nudge,
    funnel,
    latestEval: latestEval ?? null,
    usage,
    modesToday,
    caseModes,
  };
}
