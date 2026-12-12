"use client";
import { Minus, Plus } from "lucide-react";

export function Stepper({
  id,
  value,
  onChange,
  min = 0,
  max = 3650,
  disabled,
}: {
  id: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const btn =
    "flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card text-ink disabled:opacity-50";
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Fewer days"
        className={btn}
        disabled={disabled}
        onClick={() => onChange(clamp(value - 1))}
      >
        <Minus size={20} aria-hidden="true" />
      </button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={Number.isNaN(value) ? "" : value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value === "" ? NaN : clamp(Number(e.target.value)))}
        className="min-h-11 w-20 rounded-card border border-line bg-white px-2 text-center text-base text-ink disabled:opacity-50"
      />
      <button
        type="button"
        aria-label="More days"
        className={btn}
        disabled={disabled}
        onClick={() => onChange(clamp((Number.isNaN(value) ? 0 : value) + 1))}
      >
        <Plus size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
