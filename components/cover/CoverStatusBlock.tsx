import { HelpCircle, ShieldCheck, ShieldOff } from "lucide-react";
import { copy } from "@/lib/copy";
import { formatDay, type CoverResult } from "@/lib/cover";

/** Status is always stated in words, never by colour alone. */
export function CoverStatusBlock({ cover }: { cover: CoverResult }) {
  if (cover.status === "inside" && cover.daysLeft !== null && cover.endsOn) {
    const last = cover.daysLeft === 0;
    return (
      <div
        className="flex items-center gap-3 rounded-xl bg-primary-soft p-3 text-ink"
        data-testid="cover-status"
        data-status="inside"
      >
        <ShieldCheck
          size={28}
          strokeWidth={1.75}
          className="shrink-0 text-primary"
          aria-hidden="true"
        />
        <div>
          {last ? (
            <p className="text-base font-semibold">{copy.cover.endsToday}</p>
          ) : (
            <p>
              <span className="font-display text-[34px] font-bold leading-10">
                {cover.daysLeft}
              </span>{" "}
              <span className="text-base font-semibold">
                {cover.daysLeft === 1 ? copy.cover.dayLeft : copy.cover.daysLeft}
              </span>
            </p>
          )}
          <p className="text-sm">
            {copy.cover.until} {formatDay(cover.endsOn)}
          </p>
        </div>
      </div>
    );
  }
  if (cover.status === "outside" && cover.endsOn) {
    return (
      <div
        className="flex items-center gap-3 rounded-xl bg-attention-soft p-3 text-ink"
        data-testid="cover-status"
        data-status="outside"
      >
        <ShieldOff
          size={28}
          strokeWidth={1.75}
          className="shrink-0 text-attention"
          aria-hidden="true"
        />
        <p className="text-base font-semibold">
          {copy.cover.endedOn} {formatDay(cover.endsOn)}
        </p>
      </div>
    );
  }
  return (
    <div
      className="flex items-center gap-3 rounded-xl bg-surface p-3 text-ink"
      data-testid="cover-status"
      data-status="unknown"
    >
      <HelpCircle size={28} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />
      <div>
        <p className="text-base font-semibold">{copy.cover.coverUnknown}</p>
        <p className="text-sm">{copy.cover.checkBooking}</p>
      </div>
    </div>
  );
}
