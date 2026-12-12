"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { copy } from "@/lib/copy";
import { createSample } from "@/lib/actions/services";

export function SampleButton() {
  const [pending, start] = useTransition();
  const router = useRouter();
  const { toast } = useToast();
  return (
    <Button
      variant="ghost"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await createSample();
          if (!r.ok) return toast(r.error.message);
          router.push(`/app/cover?new=${r.data.id}`);
          router.refresh();
        })
      }
    >
      {pending ? "Adding…" : copy.cover.trySample}
    </Button>
  );
}
