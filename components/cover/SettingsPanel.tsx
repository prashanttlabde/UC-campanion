"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, KeyRound, Smartphone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { Field, Input } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { copy } from "@/lib/copy";
import { createRecoveryCode, deleteAllData, restoreWithCode } from "@/lib/session/actions";

function Row({
  icon,
  title,
  body,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-card border border-line bg-card p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-primary">{icon}</span>
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-sm">{body}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

export function SettingsPanel() {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const [code, setCode] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [restore, setRestore] = useState("");
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [delError, setDelError] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Your data</h2>

      <Row
        icon={<KeyRound size={24} strokeWidth={1.75} aria-hidden="true" />}
        title={copy.settings.recoveryTitle}
        body={copy.settings.recoveryBody}
      >
        {code ? (
          <div className="space-y-2">
            <p
              className="rounded-xl bg-surface p-3 font-display text-xl font-bold text-ink"
              data-testid="recovery-code"
            >
              {code}
            </p>
            <p className="text-sm font-semibold text-attention">{copy.settings.recoveryWarn}</p>
            <CopyButton text={code} />
          </div>
        ) : (
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await createRecoveryCode();
                if (r.ok) setCode(r.data.code);
                else setCodeError(r.error.message);
              })
            }
          >
            Show my recovery code
          </Button>
        )}
        {codeError ? (
          <p role="alert" className="text-sm font-semibold text-attention">
            {codeError}
          </p>
        ) : null}
      </Row>

      <Row
        icon={<Smartphone size={24} strokeWidth={1.75} aria-hidden="true" />}
        title={copy.settings.restoreTitle}
        body={copy.settings.restoreBody}
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setRestoreError(null);
            start(async () => {
              const r = await restoreWithCode({ code: restore });
              if (!r.ok) return setRestoreError(r.error.message);
              toast("Opened your data on this device.");
              router.push("/app/cover");
              router.refresh();
            });
          }}
        >
          <Field label="Recovery words" htmlFor="restore-code" error={restoreError ?? undefined}>
            <Input
              id="restore-code"
              placeholder="four words"
              autoComplete="off"
              value={restore}
              onChange={(e) => setRestore(e.target.value)}
            />
          </Field>
          <Button type="submit" variant="secondary" disabled={pending || !restore.trim()}>
            Open my data
          </Button>
        </form>
      </Row>

      <Row
        icon={<Trash2 size={24} strokeWidth={1.75} className="text-attention" aria-hidden="true" />}
        title={copy.settings.deleteTitle}
        body={copy.settings.deleteBody}
      >
        <Button variant="danger" onClick={() => setSheet(true)}>
          {copy.settings.deleteTitle}
        </Button>
      </Row>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Delete everything?">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setDelError(null);
            start(async () => {
              const r = await deleteAllData({ confirm });
              if (!r.ok) return setDelError(r.error.message);
              setSheet(false);
              toast("All your data was deleted.");
              router.push("/app/cover");
              router.refresh();
            });
          }}
        >
          <p>This removes your services, notes and cases for good. Type DELETE to confirm.</p>
          <Field label="Type DELETE" htmlFor="delete-confirm" error={delError ?? undefined}>
            <Input
              id="delete-confirm"
              autoComplete="off"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </Field>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setSheet(false)}
            >
              {copy.cover.cancel}
            </Button>
            <Button
              type="submit"
              variant="danger"
              className="flex-1"
              disabled={pending || confirm !== "DELETE"}
            >
              Delete all
            </Button>
          </div>
        </form>
      </Sheet>

      <h2 className="pt-2 text-sm font-semibold uppercase tracking-wide text-muted">About</h2>
      <ul className="divide-y divide-line rounded-card border border-line bg-card">
        {[
          ["About this concept", "/about"],
          ["Privacy", "/privacy"],
          ["How it works", "/#how"],
        ].map(([label, href]) => (
          <li key={href}>
            <Link
              href={href}
              className="flex min-h-12 items-center justify-between px-4 text-base text-ink"
            >
              {label}
              <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
