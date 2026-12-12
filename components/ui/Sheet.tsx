"use client";
import { useEffect, useRef } from "react";

/** Bottom sheet built on the native <dialog> element (focus trap + Esc for free). */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="sheet-title"
      className="m-0 mt-auto w-full max-w-120 rounded-t-card bg-card p-5 backdrop:bg-ink/40 sm:m-auto sm:rounded-card"
    >
      <h2 id="sheet-title" className="mb-3 text-xl font-bold">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
