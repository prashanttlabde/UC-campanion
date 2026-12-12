import Link from "next/link";
import { BackHeader } from "@/components/shell/PageHeader";
import { CaseStatusBadge } from "@/components/cover/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass } from "@/components/ui/Button";
import { getWorkspace } from "@/lib/session";
import { listCases } from "@/lib/db/queries/cases";
import { toCaseResult } from "@/lib/cases";
import { formatDay } from "@/lib/cover";
import { ISSUE_LABELS } from "@/lib/validation/enums";

export const dynamic = "force-dynamic";

export default async function CasesPage() {
  const ws = await getWorkspace();
  const cases = ws ? (await listCases(ws.id)).map(toCaseResult) : [];
  return (
    <>
      <BackHeader title="Cases" href="/app/cover" />
      <main className="p-4">
        {cases.length === 0 ? (
          <EmptyState
            title="No cases yet"
            body="When something goes wrong, your next steps and summary are saved here."
          >
            <Link href="/app/cover/help" className={buttonClass("primary")}>
              Something went wrong
            </Link>
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {cases.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/app/cover/cases/${c.id}`}
                  className="block space-y-2 rounded-card border border-line bg-card p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold text-ink">
                      {c.refused ? "Request I can't do" : ISSUE_LABELS[c.issueType]}
                    </span>
                    <CaseStatusBadge resolved={c.resolved} />
                  </div>
                  <p className="line-clamp-2 text-sm">{c.refused ? c.steps[0] : c.caseSummary}</p>
                  <p className="text-sm text-muted">{formatDay(c.createdAt.slice(0, 10))}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
