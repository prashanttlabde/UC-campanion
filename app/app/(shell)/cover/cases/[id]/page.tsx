import { notFound } from "next/navigation";
import { BackHeader } from "@/components/shell/PageHeader";
import { ResultView } from "@/components/cover/ResultView";
import { ResolveCard } from "@/components/cover/ResolveCard";
import { CaseStatusBadge } from "@/components/cover/StatusBadge";
import { getWorkspace } from "@/lib/session";
import { getCaseById } from "@/lib/db/queries/cases";
import { toCaseResult } from "@/lib/cases";
import { IdSchema } from "@/lib/validation/service";

export const dynamic = "force-dynamic";

export default async function CaseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ws = await getWorkspace();
  if (!ws || !IdSchema.safeParse(id).success) notFound();
  const row = await getCaseById(ws.id, id);
  if (!row) notFound();
  const result = toCaseResult(row);
  return (
    <>
      <BackHeader title="Case" href="/app/cover/cases" />
      <main className="space-y-4 p-4">
        <CaseStatusBadge resolved={result.resolved} />
        <ResultView result={result} />
        <ResolveCard id={result.id} resolved={result.resolved} resolvedAt={result.resolvedAt} />
      </main>
    </>
  );
}
