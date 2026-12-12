"use client";
import { useState } from "react";
import { Button } from "./Button";
import { useToast } from "./Toast";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  const { toast } = useToast();
  return (
    <Button
      variant="secondary"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          toast("Copied");
          window.setTimeout(() => setDone(false), 2000);
        } catch {
          toast("Couldn't copy. Select the text and copy it by hand.");
        }
      }}
    >
      {done ? "Copied ✓" : label}
    </Button>
  );
}
