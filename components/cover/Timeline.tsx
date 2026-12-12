import { formatDay } from "@/lib/cover";

export type TimelineItem = {
  id: string;
  serviceDate: string;
  workDone: string;
  parts: string | null;
  proFirstName: string | null;
};

export function Timeline({ items }: { items: TimelineItem[] }) {
  if (!items.length) return <p className="text-sm text-muted">No services logged for this yet.</p>;
  return (
    <ol className="relative ml-2 space-y-5 border-l-2 border-line pl-5">
      {items.map((s) => (
        <li key={s.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-primary"
          />
          <p className="text-sm font-semibold text-ink">{formatDay(s.serviceDate)}</p>
          <p className="text-base">{s.workDone}</p>
          {s.parts ? <p className="text-sm text-muted">Parts: {s.parts}</p> : null}
          {s.proFirstName ? <p className="text-sm text-muted">Done by {s.proFirstName}</p> : null}
        </li>
      ))}
    </ol>
  );
}
