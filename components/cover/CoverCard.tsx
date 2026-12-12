import Link from "next/link";
import { NotebookPen, Pencil } from "lucide-react";
import { CATEGORY_LABELS, type Category } from "@/lib/validation/enums";
import { copy } from "@/lib/copy";
import { formatDay } from "@/lib/cover";
import type { CoverCardData } from "@/lib/cover/load";
import type { PolicyFact } from "@/lib/db/queries/policyFacts";
import { buttonClass } from "@/components/ui/Button";
import { CoverStatusBlock } from "./CoverStatusBlock";
import { ContinuityLine } from "./ContinuityLine";
import { FirstWeekChecks } from "./FirstWeekChecks";
import { DeleteServiceButton } from "./DeleteServiceButton";

export function CoverCard({
  data,
  samePro,
  highlight,
}: {
  data: CoverCardData;
  samePro: PolicyFact | null;
  highlight?: boolean;
}) {
  const { service: s, cover, checks, policy } = data;
  const label = s.applianceLabel ?? CATEGORY_LABELS[s.category as Category] ?? s.category;
  return (
    <article
      id={`service-${s.id}`}
      className={`space-y-3 rounded-card border border-line bg-card p-4 ${highlight ? "flash" : ""}`}
      aria-label={label}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold">{label}</h2>
        <span className="rounded-full bg-surface px-2 py-0.5 text-xs text-body">
          {CATEGORY_LABELS[s.category as Category] ?? s.category}
        </span>
        {s.isSample ? (
          <span className="rounded-full bg-attention-soft px-2 py-0.5 text-xs font-bold text-attention">
            {copy.cover.sample}
          </span>
        ) : null}
      </div>
      <p className="line-clamp-2 text-sm text-body">
        {formatDay(s.serviceDate)} · {s.workDone}
      </p>

      <CoverStatusBlock cover={cover} />

      {s.proFirstName ? (
        <ContinuityLine
          name={s.proFirstName}
          fact={samePro?.fact ?? null}
          sourceUrl={samePro?.sourceUrl ?? null}
          caveat={samePro?.caveat ?? null}
        />
      ) : null}

      {checks.length ? <FirstWeekChecks items={checks} /> : null}

      {policy.map((p) => (
        <p key={p.key} className="text-xs leading-4 text-muted">
          {copy.cover.policyLead} {p.fact}{" "}
          <a
            href={p.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline"
          >
            {copy.cover.source} ↗
          </a>
          . {p.caveat}
        </p>
      ))}

      <Link href={`/app/cover/help?service=${s.id}`} className={buttonClass("secondary", "w-full")}>
        {copy.cover.wentWrong}
      </Link>
      <div className="flex gap-2">
        {s.applianceId ? (
          <Link
            href={`/app/cover/notes/${s.applianceId}`}
            aria-label={`${copy.cover.homeNotes} for ${label}`}
            className={buttonClass("secondary", "flex-1")}
          >
            <NotebookPen size={20} strokeWidth={1.75} aria-hidden="true" />
            <span className="text-sm">{copy.cover.homeNotes}</span>
          </Link>
        ) : null}
        <Link
          href={`/app/cover/services/${s.id}/edit`}
          aria-label={`Edit ${label}`}
          className={buttonClass("secondary")}
        >
          <Pencil size={20} strokeWidth={1.75} aria-hidden="true" />
          <span className="sr-only">Edit</span>
        </Link>
        <DeleteServiceButton id={s.id} label={label} />
      </div>
    </article>
  );
}
