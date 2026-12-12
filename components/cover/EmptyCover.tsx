import Link from "next/link";
import { LifeBuoy, ShieldCheck, ClipboardList, ShieldPlus } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { copy } from "@/lib/copy";
import { SampleButton } from "./SampleButton";

const ICONS = [ClipboardList, ShieldPlus, LifeBuoy];

export function EmptyCover() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center gap-3 rounded-card border border-line bg-card p-6 text-center">
        <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-primary-soft text-primary">
          <ShieldCheck size={36} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <h2 className="text-xl font-semibold">{copy.cover.emptyTitle}</h2>
        <p>{copy.cover.emptyBody}</p>
        <Link href="/app/cover/log" className={buttonClass("primary", "w-full")}>
          {copy.cover.logLast}
        </Link>
        <SampleButton />
      </div>
      <section aria-labelledby="how">
        <h2 id="how" className="mb-3 text-xl font-semibold">
          {copy.cover.howTitle}
        </h2>
        <ol className="grid grid-cols-3 gap-2">
          {copy.cover.how.map((h, i) => {
            const Icon = ICONS[i];
            return (
              <li
                key={h.title}
                className="flex flex-col items-center gap-1 rounded-tile bg-surface p-3 text-center"
              >
                <Icon size={24} strokeWidth={1.75} className="text-primary" aria-hidden="true" />
                <span className="text-sm font-semibold text-ink">
                  {i + 1}. {h.title}
                </span>
                <span className="text-sm">{h.body}</span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
