"use client";
import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/Button";

const REASONS = [
  ["wrong_issue_type", "Wrong issue type"],
  ["wrong_cover", "Wrong cover"],
  ["not_useful", "Not useful"],
  ["other", "Other"],
] as const;

export function FeedbackBar({ caseId }: { caseId: string }) {
  const [state, setState] = useState<"ask" | "reason" | "done" | "error">("ask");

  async function send(rightNextStep: boolean, reason?: string) {
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ caseId, rightNextStep, reason }),
      });
      setState(res.ok ? (rightNextStep || reason ? "done" : "reason") : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "done")
    return <p className="text-base font-semibold text-ink">Thanks for letting us know.</p>;
  return (
    <section aria-labelledby="fb" className="space-y-3 rounded-card border border-line bg-card p-4">
      <h2 id="fb" className="text-base font-semibold">
        Was this the right next step?
      </h2>
      {state === "reason" ? (
        <div>
          <p className="mb-2 text-sm">What was off? (optional)</p>
          <div className="flex flex-wrap gap-2">
            {REASONS.map(([value, label]) => (
              <Button key={value} variant="secondary" onClick={() => send(false, value)}>
                {label}
              </Button>
            ))}
            <Button variant="ghost" onClick={() => setState("done")}>
              Skip
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => send(true)}>
            <ThumbsUp size={20} strokeWidth={1.75} aria-hidden="true" /> Yes
          </Button>
          <Button variant="secondary" className="flex-1" onClick={() => send(false)}>
            <ThumbsDown size={20} strokeWidth={1.75} aria-hidden="true" /> No
          </Button>
        </div>
      )}
      {state === "error" ? (
        <p role="alert" className="text-sm font-semibold text-attention">
          Couldn&apos;t save that. Try again.
        </p>
      ) : null}
    </section>
  );
}
