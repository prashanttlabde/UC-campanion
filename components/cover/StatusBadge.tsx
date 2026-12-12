import { CheckCircle2, CircleDashed, CircleDot, XCircle } from "lucide-react";

type Resolved = "yes" | "partly" | "no" | null;

export function CaseStatusBadge({ resolved }: { resolved: Resolved }) {
  const map = {
    open: { label: "Open", Icon: CircleDashed, cls: "text-ink bg-surface" },
    yes: { label: "Resolved", Icon: CheckCircle2, cls: "text-ink bg-primary-soft" },
    partly: { label: "Partly resolved", Icon: CircleDot, cls: "text-ink bg-surface" },
    no: { label: "Not resolved", Icon: XCircle, cls: "text-attention bg-attention-soft" },
  } as const;
  const { label, Icon, cls } = map[resolved ?? "open"];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold ${cls}`}
    >
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
      {label}
    </span>
  );
}
