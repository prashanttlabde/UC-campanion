import Link from "next/link";
import { Plus, Settings } from "lucide-react";
import { getWorkspace } from "@/lib/session";
import { loadCoverCards } from "@/lib/cover/load";
import { CoverCard } from "@/components/cover/CoverCard";
import { EmptyCover } from "@/components/cover/EmptyCover";
import { buttonClass } from "@/components/ui/Button";
import { ConfidenceCard } from "@/components/cover/ConfidenceCard";
import { hasEvent } from "@/lib/db/queries/events";
import { listCases } from "@/lib/db/queries/cases";
import { logEvent } from "@/lib/events";
import { copy } from "@/lib/copy";

export const dynamic = "force-dynamic";

export default async function CoverPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const { new: highlightId } = await searchParams;
  const ws = await getWorkspace();
  const bundle = ws ? await loadCoverCards(ws.id) : { cards: [], samePro: null };
  let phase: "before" | "after" | null = "before";
  if (ws) {
    const [hasBefore, hasAfter, caseCount] = await Promise.all([
      hasEvent(ws.id, "confidence_before"),
      hasEvent(ws.id, "confidence_after"),
      listCases(ws.id).then((c) => c.length),
    ]);
    phase = caseCount > 0 ? (hasAfter ? null : "after") : hasBefore ? null : "before";
    await logEvent(ws.id, "cover_viewed", { services: Math.min(bundle.cards.length, 20) });
  }
  return (
    <main className="space-y-6 px-4 pb-6 pt-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold leading-[34px]">{copy.cover.title}</h1>
          <p className="mt-1 text-sm text-muted">{copy.cover.subtitle}</p>
        </div>
        <Link
          href="/app/cover/settings"
          aria-label="Settings"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-ink"
        >
          <Settings size={24} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </header>

      <nav aria-label="Quick actions" className="-mx-4 flex gap-2 overflow-x-auto px-4">
        <Link href="/app/cover/log" className={buttonClass("primary", "shrink-0")}>
          <Plus size={20} strokeWidth={1.75} aria-hidden="true" />
          {copy.cover.logService}
        </Link>
        <Link href="/app/cover/help" className={buttonClass("secondary", "shrink-0")}>
          {copy.cover.wentWrong}
        </Link>
        <Link href="/app/cover/notes" className={buttonClass("secondary", "shrink-0")}>
          {copy.cover.homeNotes}
        </Link>
      </nav>

      {phase ? <ConfidenceCard phase={phase} /> : null}

      {bundle.cards.length === 0 ? (
        <EmptyCover />
      ) : (
        <div className="space-y-4">
          {bundle.cards.map((c) => (
            <CoverCard
              key={c.service.id}
              data={c}
              samePro={bundle.samePro}
              highlight={c.service.id === highlightId}
            />
          ))}
        </div>
      )}
    </main>
  );
}
