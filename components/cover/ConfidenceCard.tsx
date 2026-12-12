"use client";
import { useState, useSyncExternalStore, useTransition } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { saveConfidence } from "@/lib/actions/confidence";

type Phase = "before" | "after";
const KNOWS = [
  ["yes", "Yes"],
  ["no", "No"],
  ["not_sure", "Not sure"],
] as const;

const key = (p: Phase) => `cc_conf_${p}_skipped`;
const subscribe = (cb: () => void) => {
  window.addEventListener("cc-conf-change", cb);
  return () => window.removeEventListener("cc-conf-change", cb);
};

/** Dismissible 2-question card for user testing. Never a blocking modal. */
export function ConfidenceCard({ phase }: { phase: Phase }) {
  const skipped = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key(phase)) === "1";
      } catch {
        return false;
      }
    },
    () => true,
  );
  const [knows, setKnows] = useState<(typeof KNOWS)[number][0] | null>(null);
  const [likely, setLikely] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { toast } = useToast();

  if (skipped && !done) return null;
  if (done) {
    return (
      <p className="rounded-card border border-line bg-primary-soft p-4 text-base font-semibold text-ink">
        Thanks. That helps.
      </p>
    );
  }

  const skip = () => {
    try {
      localStorage.setItem(key(phase), "1");
      window.dispatchEvent(new Event("cc-conf-change"));
    } catch {
      /* ignore */
    }
  };

  return (
    <section
      aria-labelledby={`conf-${phase}`}
      className="relative space-y-4 rounded-card border border-line bg-primary-soft p-4"
    >
      <button
        type="button"
        onClick={skip}
        aria-label="Skip these questions"
        className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full text-ink"
      >
        <X size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
      <h2 id={`conf-${phase}`} className="pr-10 text-base font-semibold text-ink">
        {phase === "before"
          ? "Two quick questions before you start"
          : "Two quick questions, now that you've tried it"}
      </h2>
      <fieldset>
        <legend className="mb-2 text-sm text-ink">
          Do you know what you&apos;re covered for on your last booking?
        </legend>
        <div className="flex gap-2">
          {KNOWS.map(([v, label]) => (
            <label
              key={v}
              className={cn(
                "flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full border text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
                knows === v
                  ? "border-primary bg-primary text-white"
                  : "border-line bg-white text-ink",
              )}
            >
              <input
                type="radio"
                name={`knows-${phase}`}
                className="sr-only"
                checked={knows === v}
                onChange={() => setKnows(v)}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm text-ink">
          For your next similar job, how likely are you to use the same app vs a local person?
        </legend>
        <div className="flex items-center gap-2">
          <span className="text-xs">Local person</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className={cn(
                "flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border text-base font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary",
                likely === n
                  ? "border-primary bg-primary text-white"
                  : "border-line bg-white text-ink",
              )}
            >
              <input
                type="radio"
                name={`likely-${phase}`}
                className="sr-only"
                checked={likely === n}
                onChange={() => setLikely(n)}
              />
              {n}
            </label>
          ))}
          <span className="text-xs">Same app</span>
        </div>
      </fieldset>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-attention">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button
          disabled={pending || !knows || !likely}
          onClick={() =>
            start(async () => {
              const r = await saveConfidence({ phase, knowsCover: knows!, likelihood: likely! });
              if (r.ok) {
                toast("Thanks. That helps.");
                setDone(true);
              } else setError(r.error.message);
            })
          }
        >
          Save
        </Button>
        <Button variant="ghost" onClick={skip}>
          Skip
        </Button>
      </div>
    </section>
  );
}
