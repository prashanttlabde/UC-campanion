"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";
import { copy } from "@/lib/copy";
import { deleteService } from "@/lib/actions/services";

export function DeleteServiceButton({ id, label }: { id: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const { toast } = useToast();
  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${label}`}
        onClick={() => setOpen(true)}
        className={buttonClass("secondary")}
      >
        <Trash2 size={20} strokeWidth={1.75} aria-hidden="true" />
        <span className="sr-only">Delete</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={copy.cover.deleteTitle}>
        <p className="mb-4">{copy.cover.deleteBody}</p>
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
            {copy.cover.cancel}
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await deleteService(id);
                setOpen(false);
                toast(r.ok ? copy.cover.deleted : r.error.message);
                router.refresh();
              })
            }
          >
            {copy.cover.delete}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
