import Link from "next/link";
import { Sparkles } from "lucide-react";
import { AvatarButton, CategoryGrid, SearchPill } from "@/components/shell/HostParts";
import { CoverStatusBadge } from "@/components/cover/CoverStatusBadge";
import { buttonClass } from "@/components/ui/Button";
import { getWorkspace } from "@/lib/session";
import { loadCoverCards } from "@/lib/cover/load";
import { formatDay } from "@/lib/cover";

export const dynamic = "force-dynamic";

export default async function HostHome() {
  const ws = await getWorkspace();
  const recent = ws ? (await loadCoverCards(ws.id)).cards.slice(0, 3) : [];
  return (
    <main>
      <header className="space-y-4 bg-gradient-to-br from-host-from to-host-to px-4 pb-5 pt-5 text-white">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[28px] font-bold leading-[34px]">In 30 mins</p>
            <p className="text-sm text-white/85">Your area ▾</p>
          </div>
          <AvatarButton />
        </div>
        <SearchPill />
      </header>

      <div className="space-y-6 px-4 py-6">
        <section className="flex items-start gap-3 rounded-card border border-line bg-primary-soft p-4">
          <Sparkles
            size={24}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div className="space-y-3">
            <p className="text-base font-semibold text-ink">
              New: keep your cover and home history in one place
            </p>
            <Link href="/app/cover" className={buttonClass("primary")}>
              Open My Cover
            </Link>
          </div>
        </section>

        <section aria-labelledby="cats">
          <h2 id="cats" className="mb-3 text-xl font-semibold">
            What do you need?
          </h2>
          <CategoryGrid />
        </section>

        {recent.length ? (
          <section aria-labelledby="recent">
            <h2 id="recent" className="mb-3 text-xl font-semibold">
              Recently done
            </h2>
            <ul className="space-y-2">
              {recent.map(({ service, cover }) => (
                <li key={service.id}>
                  <Link
                    href={`/app/cover#service-${service.id}`}
                    className="flex min-h-14 items-center justify-between gap-3 rounded-tile border border-line bg-card p-3"
                  >
                    <span>
                      <span className="block text-base font-semibold text-ink">
                        {service.applianceLabel ?? "Service"}
                      </span>
                      <span className="text-sm text-muted">{formatDay(service.serviceDate)}</span>
                    </span>
                    <CoverStatusBadge cover={cover} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
