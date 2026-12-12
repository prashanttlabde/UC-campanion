import Link from "next/link";
import { Plus, Settings } from "lucide-react";
import { getWorkspace } from "@/lib/session";
import { loadCoverCards } from "@/lib/cover/load";
import { CoverCard } from "@/components/cover/CoverCard";
import { EmptyCover } from "@/components/cover/EmptyCover";
import { buttonClass } from "@/components/ui/Button";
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
  return (
    <main className="space-y-6 px-4 pb-6 pt-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold leading-[34px]">{copy.cover.title}</h1>
          <p className="mt-1 text-sm text-muted">{copy.cover.subtitle}</p>
        </div>
        <Link href="/app/cover/settings" aria-label="Settings" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-ink">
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

      {bundle.cards.length === 0 ? (
        <EmptyCover />
      ) : (
        <div className="space-y-4">
          {bundle.cards.map((c) => (
            <CoverCard key={c.service.id} data={c} samePro={bundle.samePro} highlight={c.service.id === highlightId} />
          ))}
        </div>
      )}
    </main>
  );
}
