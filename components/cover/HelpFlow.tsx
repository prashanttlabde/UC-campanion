"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import { Toggle } from "@/components/ui/Toggle";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";
import { SAMPLE_TEXT } from "@/lib/ai/sample";
import { ResultView } from "./ResultView";
import { ConfidenceCard } from "./ConfidenceCard";
import { CaseResultSchema, type CaseResult } from "@/lib/validation/case";

export type HelpService = { id: string; label: string; isSample: boolean };

const PLACEHOLDERS = [
  "AC phir se cooling nahi kar raha",
  "The plumber didn't show up",
  "Charged extra for a part",
];
const STEP_LABELS: Record<string, string> = {
  classify_issue: "Understanding your issue",
  check_cover: "Checking your cover",
  get_service_history: "Looking up your service history",
  lookup_public_policy: "Checking public policy",
  plan_for_today: "Preparing safety steps",
  build_case_summary: "Preparing your summary",
};

type Stage = "input" | "loading" | "result" | "error";

export function HelpFlow({
  services,
  preselect,
  showAfterCard,
}: {
  services: HelpService[];
  preselect: string | null;
  showAfterCard: boolean;
}) {
  const [serviceId, setServiceId] = useState<string | null>(preselect);
  const [text, setText] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [stage, setStage] = useState<Stage>("input");
  const [steps, setSteps] = useState<string[]>([]);
  const [result, setResult] = useState<CaseResult | null>(null);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const [ph, setPh] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setInterval(() => setPh((p) => (p + 1) % PLACEHOLDERS.length), 3500);
    return () => clearInterval(t);
  }, []);

  const selected = services.find((s) => s.id === serviceId) ?? null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (text.trim().length < 3) {
      setError({ message: "Tell us what went wrong.", retryable: false });
      return;
    }
    setError(null);
    setSteps([]);
    setStage("loading");
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ serviceId, text, urgent }),
      });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        setError({
          message:
            j?.error?.message ??
            "Something went wrong on our side. Your text is still here. Try again.",
          retryable: res.status !== 429,
        });
        setStage("error");
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let done = false;
      while (!done) {
        const chunk = await reader.read();
        done = chunk.done;
        buf += dec.decode(chunk.value ?? new Uint8Array(), { stream: !done });
        const frames = buf.split("\n\n");
        buf = frames.pop() ?? "";
        for (const f of frames) {
          const line = f.replace(/^data: /, "");
          if (!line) continue;
          const ev = JSON.parse(line) as {
            type: string;
            name?: string;
            case?: unknown;
            message?: string;
          };
          if (ev.type === "tool" && ev.name) setSteps((s) => [...s, ev.name as string]);
          if (ev.type === "result") {
            setResult(CaseResultSchema.parse(ev.case));
            setStage("result");
            requestAnimationFrame(() => resultRef.current?.focus());
          }
          if (ev.type === "error") {
            setError({
              message:
                ev.message ??
                "Something went wrong on our side. Your text is still here. Try again.",
              retryable: true,
            });
            setStage("error");
          }
        }
      }
      setStage((s) => (s === "loading" ? "error" : s));
      setError(
        (er) =>
          er ?? {
            message: "Something went wrong on our side. Your text is still here. Try again.",
            retryable: true,
          },
      );
    } catch {
      setError({
        message: "Something went wrong on our side. Your text is still here. Try again.",
        retryable: true,
      });
      setStage("error");
    }
  }

  if (stage === "loading") {
    return (
      <div className="space-y-4 p-4" aria-live="polite" aria-busy="true">
        <h1 className="text-[28px] font-bold leading-[34px]">Working on it</h1>
        <ol className="space-y-3 rounded-card border border-line bg-card p-4">
          {(steps.length ? steps : ["classify_issue"]).map((s, i, arr) => {
            const last = i === arr.length - 1;
            return (
              <li key={s + i} className="flex items-center gap-3 text-base text-ink">
                {last ? (
                  <Loader2 size={20} className="animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <Check size={20} className="text-primary" aria-hidden="true" />
                )}
                {STEP_LABELS[s] ?? s}
                {last ? "…" : ""}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  if (stage === "result" && result) {
    return (
      <div className="space-y-4 p-4">
        <div ref={resultRef} tabIndex={-1} className="outline-none">
          <h1 className="mb-4 text-[28px] font-bold leading-[34px]">Your next steps</h1>
          <ResultView result={result} showFeedback />
        </div>
        {showAfterCard ? <ConfidenceCard phase="after" /> : null}
        <div className="flex gap-2">
          <Link
            href={`/app/cover/cases/${result.id}`}
            className={buttonClass("secondary", "flex-1")}
          >
            Open this case
          </Link>
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => {
              setStage("input");
              setResult(null);
              setText("");
            }}
          >
            Start another
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5 p-4 pb-28" noValidate>
      <h1 className="text-[28px] font-bold leading-[34px]">What went wrong?</h1>

      <fieldset>
        <legend className="mb-1.5 text-base font-semibold text-ink">
          Related service (optional)
        </legend>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {[{ id: null, label: "Not linked to a service" }, ...services].map((s) => (
            <label
              key={s.id ?? "none"}
              className={cn(
                "flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border px-4 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary",
                serviceId === s.id
                  ? "border-primary bg-primary text-white"
                  : "border-line bg-card text-ink",
              )}
            >
              <input
                type="radio"
                name="service"
                className="sr-only"
                checked={serviceId === s.id}
                onChange={() => setServiceId(s.id)}
              />
              {s.label}
            </label>
          ))}
        </div>
      </fieldset>

      <Field
        label="Describe the problem"
        htmlFor="issue-text"
        hint="English, Hindi or Hinglish is fine."
        error={error?.retryable === false ? error.message : undefined}
      >
        <Textarea
          id="issue-text"
          maxLength={1000}
          placeholder={PLACEHOLDERS[ph]}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Field>
      {selected?.isSample && !text ? (
        <Button variant="ghost" onClick={() => setText(SAMPLE_TEXT)}>
          Use the sample problem
        </Button>
      ) : null}

      <Toggle
        id="urgent"
        label="It's urgent / happening today"
        checked={urgent}
        onChange={setUrgent}
      />
      <p className="rounded-xl bg-primary-soft p-3 text-sm text-ink">{copy.privacyNotice}</p>

      {stage === "error" && error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-attention-soft p-3 text-sm font-semibold text-attention"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          {error.message}
        </div>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[430px] border-t border-line bg-white p-4">
        <Button type="submit" className="w-full">
          {stage === "error" && error?.retryable ? "Retry" : "Get my next steps"}
        </Button>
      </div>
    </form>
  );
}
