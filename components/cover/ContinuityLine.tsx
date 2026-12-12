"use client";
import { useState } from "react";
import { UserRound } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { copy } from "@/lib/copy";

export function ContinuityLine({
  name,
  fact,
  sourceUrl,
  caveat,
}: {
  name: string;
  fact: string | null;
  sourceUrl: string | null;
  caveat: string | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-start gap-2 text-sm text-body">
      <UserRound
        size={20}
        strokeWidth={1.75}
        className="mt-0.5 shrink-0 text-primary"
        aria-hidden="true"
      />
      <p>
        {copy.cover.lastDoneBy(name)}{" "}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-h-6 font-semibold text-primary underline"
        >
          {copy.cover.why}
        </button>
      </p>
      <Sheet open={open} onClose={() => setOpen(false)} title="Asking for the same professional">
        <div className="space-y-3 text-base">
          <p>{fact ?? copy.unknown}</p>
          {sourceUrl ? (
            <p className="text-sm">
              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-primary underline"
              >
                {copy.cover.source} ↗
              </a>
            </p>
          ) : null}
          {caveat ? <p className="text-sm text-muted">{caveat}</p> : null}
          <Button className="w-full" onClick={() => setOpen(false)}>
            Close
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
