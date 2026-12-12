"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { copy } from "@/lib/copy";
import { addHomeNote, deleteHomeNote } from "@/lib/actions/notes";

export function NotesPanel({
  applianceId,
  notes,
}: {
  applianceId: string;
  notes: Array<{ id: string; body: string }>;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const { toast } = useToast();

  return (
    <div className="space-y-4">
      {notes.length ? (
        <ul className="space-y-2">
          {notes.map((n) => (
            <li
              key={n.id}
              className="flex items-start justify-between gap-2 rounded-tile border border-line bg-card p-3"
            >
              <p className="text-base">{n.body}</p>
              <button
                type="button"
                aria-label={`Delete note: ${n.body.slice(0, 30)}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-attention"
                onClick={() =>
                  start(async () => {
                    const r = await deleteHomeNote(n.id);
                    if (!r.ok) toast(r.error.message);
                    router.refresh();
                  })
                }
              >
                <Trash2 size={20} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">No notes yet.</p>
      )}
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => {
            const r = await addHomeNote({ applianceId, body: text });
            if (!r.ok) return setError(r.error.message);
            setText("");
            router.refresh();
          });
        }}
      >
        <Field label={copy.notes.addNote} htmlFor="note-body" error={error ?? undefined}>
          <Textarea
            id="note-body"
            maxLength={300}
            placeholder={copy.notes.notePlaceholder}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        <p className="text-sm text-muted">{copy.privacyNotice}</p>
        <Button type="submit" variant="secondary" disabled={pending || !text.trim()}>
          {copy.notes.addNote}
        </Button>
      </form>
    </div>
  );
}
