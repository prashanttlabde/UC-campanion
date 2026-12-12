import { cn } from "@/lib/cn";

export type CoverTone = "active" | "ended" | "unknown";

const tone: Record<CoverTone, { cls: string; icon: string }> = {
  active: { cls: "border-success text-success bg-white", icon: "✓" },
  ended: { cls: "border-attention text-attention bg-white", icon: "•" },
  unknown: { cls: "border-body text-body bg-white", icon: "?" },
};

/** Cover status badge. Status is always words plus an icon, never colour alone. */
export function Badge({ tone: t, children }: { tone: CoverTone; children: React.ReactNode }) {
  const { cls, icon } = tone[t];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-sm font-semibold",
        cls,
      )}
    >
      <span aria-hidden="true">{icon}</span>
      {children}
    </span>
  );
}
