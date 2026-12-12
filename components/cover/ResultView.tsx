import { Info, Siren, UserRound } from "lucide-react";
import { CoverStatusBlock } from "./CoverStatusBlock";
import { FeedbackBar } from "./FeedbackBar";
import { CopyButton } from "@/components/ui/CopyButton";
import { SourceList } from "@/components/ui/SourceList";
import { StepList } from "@/components/ui/StepList";
import { copy } from "@/lib/copy";
import { ISSUE_LABELS } from "@/lib/validation/enums";
import type { CaseResult } from "@/lib/validation/case";

const RULES_NOTE =
  "Quick answer: our AI is busy, so this uses simple rules. It's still based on your cover and the public policy.";

/** One layout for a fresh result and a saved case. Order is fixed by the spec. */
export function ResultView({
  result,
  showFeedback = false,
}: {
  result: CaseResult;
  showFeedback?: boolean;
}) {
  if (result.refused) {
    const [intro, ...rest] = result.steps;
    return (
      <div className="space-y-4" aria-live="polite">
        <section className="space-y-3 rounded-card border border-line bg-primary-soft p-4">
          <p className="flex items-start gap-2 text-base font-semibold text-ink">
            <Info
              size={20}
              strokeWidth={1.75}
              className="mt-0.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            {intro}
          </p>
          <StepList steps={rest} />
        </section>
        <p className="text-xs leading-4 text-muted">{copy.aiDisclaimer}</p>
        {showFeedback ? <FeedbackBar caseId={result.id} /> : null}
      </div>
    );
  }
  return (
    <div className="space-y-4" aria-live="polite">
      <section
        className="space-y-3 rounded-card border border-line bg-card p-4"
        aria-label="Issue and cover"
      >
        <p className="text-sm text-muted">Issue type</p>
        <p
          className="text-lg font-semibold text-ink"
          data-testid="issue-type"
          data-issue={result.issueType}
        >
          {ISSUE_LABELS[result.issueType]}
        </p>
        {result.serviceLabel ? <p className="text-sm">About: {result.serviceLabel}</p> : null}
        <CoverStatusBlock
          cover={{
            status: result.coverStatus,
            daysLeft: result.coverDaysLeft,
            endsOn: result.coverEndsOn,
          }}
        />
      </section>

      {result.urgent && result.safetySteps ? (
        <section className="space-y-2 rounded-card border border-line bg-attention-soft p-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
            <Siren size={20} strokeWidth={1.75} className="text-attention" aria-hidden="true" /> Do
            this now
          </h2>
          <StepList steps={result.safetySteps} />
        </section>
      ) : null}

      <section className="space-y-2 rounded-card border border-line bg-card p-4">
        <h2 className="text-base font-semibold">Your next steps</h2>
        <StepList steps={result.steps} />
      </section>

      {result.samePro ? (
        <section
          className="flex items-start gap-3 rounded-card border border-line bg-primary-soft p-4"
          data-testid="same-pro"
        >
          <UserRound
            size={24}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0 text-primary"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold">Ask for the same professional</h2>
            <p className="text-sm">{result.samePro.step}</p>
          </div>
        </section>
      ) : null}

      <section className="space-y-3 rounded-card border border-line bg-card p-4">
        <h2 className="text-base font-semibold">Your case summary</h2>
        <p
          className="whitespace-pre-wrap rounded-xl bg-surface p-3 text-base"
          data-testid="case-summary"
        >
          {result.caseSummary}
        </p>
        <p className="text-sm text-muted">Paste this when you contact help in the app.</p>
        <CopyButton text={result.caseSummary} />
      </section>

      <section className="space-y-2 rounded-card border border-line bg-card p-4">
        <h2 className="text-base font-semibold">Sources</h2>
        <SourceList sources={result.sources} />
      </section>

      {result.mode === "rules" ? (
        <p
          className="flex items-start gap-2 rounded-xl bg-surface p-3 text-sm"
          data-testid="rules-note"
        >
          <Info size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
          {RULES_NOTE}
        </p>
      ) : null}
      {result.mode === "sample" ? (
        <p className="text-sm text-muted">Sample answer, built from your sample service.</p>
      ) : null}
      <p className="text-xs leading-4 text-muted">{copy.aiDisclaimer}</p>
      {showFeedback ? <FeedbackBar caseId={result.id} /> : null}
    </div>
  );
}
