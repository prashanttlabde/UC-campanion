import Link from "next/link";
import { Fan, Droplets, Wrench, Zap, Sparkles, Scissors, Home, Refrigerator } from "lucide-react";
import { BackHeader } from "@/components/shell/PageHeader";
import { CoverStatusBadge } from "@/components/cover/CoverStatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { buttonClass } from "@/components/ui/Button";
import { getWorkspace } from "@/lib/session";
import { listAppliances } from "@/lib/db/queries/appliances";
import { listServices } from "@/lib/db/queries/services";
import { computeCover, formatDay } from "@/lib/cover";
import { copy } from "@/lib/copy";

export const dynamic = "force-dynamic";

const ICONS: Record<string, typeof Fan> = {
  ac: Fan,
  appliance: Refrigerator,
  water_purifier: Droplets,
  plumbing: Wrench,
  electrical: Zap,
  cleaning: Sparkles,
  salon: Scissors,
  other: Home,
};

export default async function NotesList() {
  const ws = await getWorkspace();
  const [appliances, services] = ws
    ? await Promise.all([listAppliances(ws.id), listServices(ws.id)])
    : [[], []];
  return (
    <>
      <BackHeader title={copy.notes.title} href="/app/cover" />
      <main className="p-4">
        {appliances.length === 0 ? (
          <EmptyState title="No home notes yet" body={copy.notes.empty}>
            <Link href="/app/cover/log" className={buttonClass("primary")}>
              {copy.cover.logService}
            </Link>
          </EmptyState>
        ) : (
          <ul className="grid grid-cols-2 gap-3">
            {appliances.map((a) => {
              const mine = services.filter((s) => s.applianceId === a.id);
              const latest = mine[0];
              const Icon = ICONS[a.category] ?? Home;
              return (
                <li key={a.id}>
                  <Link
                    href={`/app/cover/notes/${a.id}`}
                    className="flex h-full min-h-32 flex-col gap-2 rounded-tile border border-line bg-card p-3"
                  >
                    <Icon
                      size={28}
                      strokeWidth={1.75}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <span className="text-base font-semibold text-ink">{a.label}</span>
                    <span className="text-sm text-muted">
                      {mine.length} service{mine.length === 1 ? "" : "s"}
                      {latest ? ` · last on ${formatDay(latest.serviceDate)}` : ""}
                    </span>
                    {latest ? (
                      <CoverStatusBadge
                        cover={computeCover(latest.serviceDate, latest.warrantyDays)}
                      />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
