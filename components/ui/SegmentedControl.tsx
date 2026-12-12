"use client";
import { cn } from "@/lib/cn";

export function SegmentedControl<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: ReadonlyArray<{ value: T; label: string }>;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="grid grid-flow-col gap-1 rounded-full bg-surface p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-11 rounded-full px-4 text-base font-semibold transition",
            value === o.value ? "bg-white text-primary shadow-sm" : "text-body",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
