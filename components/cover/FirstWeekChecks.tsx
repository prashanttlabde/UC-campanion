import { copy } from "@/lib/copy";

/** Ticking is local UI only and is not stored. */
export function FirstWeekChecks({ items }: { items: string[] }) {
  return (
    <details className="rounded-xl border border-line px-3 py-2">
      <summary className="min-h-8 cursor-pointer text-sm font-semibold text-ink">
        {copy.cover.firstWeek} ({items.length})
      </summary>
      <ul className="mt-2 space-y-2">
        {items.map((it, i) => (
          <li key={i}>
            <label className="flex min-h-8 items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
              <span>{it}</span>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}
