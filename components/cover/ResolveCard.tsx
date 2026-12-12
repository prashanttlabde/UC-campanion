"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { formatDay } from "@/lib/cover";
import { resolveCase } from "@/lib/actions/cases";

export function ResolveCard({
  id,
  resolved,
  resolvedAt,
}: {
  id: string;
  resolved: "yes" | "partly" | "no" | null;
  resolvedAt: string | null;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  if (resolved && resolvedAt) {
    return (
      <section className="rounded-card border border-line bg-card p-4">
        <p className="text-base font-semibold text-ink">
          Thanks. Marked on {formatDay(resolvedAt.slice(0, 10))}.
        </p>
      </section>
    );
  }
  return (
    <section
      aria-labelledby="fixed"
      className="space-y-3 rounded-card border border-line bg-card p-4"
    >
      <h2 id="fixed" className="text-base font-semibold">
        Did this get fixed?
      </h2>
      <div className="flex gap-2">
        {(
          [
            ["yes", "Yes"],
            ["partly", "Partly"],
            ["no", "No"],
          ] as const
        ).map(([v, label]) => (
          <Button
            key={v}
            variant="secondary"
            className="flex-1"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await resolveCase({ id, outcome: v });
                if (!r.ok) return setError(r.error.message);
                router.refresh();
              })
            }
          >
            {label}
          </Button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-attention">
          {error}
        </p>
      ) : null}
    </section>
  );
}
