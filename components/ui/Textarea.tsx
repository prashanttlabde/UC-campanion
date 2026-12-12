"use client";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { inputClass } from "./Field";

/** Textarea with a live character counter. */
export function Textarea({
  maxLength,
  className,
  defaultValue,
  onChange,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { maxLength: number }) {
  const [len, setLen] = useState(String(defaultValue ?? props.value ?? "").length);
  return (
    <div>
      <textarea
        className={cn(inputClass, "min-h-28", className)}
        maxLength={maxLength}
        defaultValue={defaultValue}
        onChange={(e) => {
          setLen(e.target.value.length);
          onChange?.(e);
        }}
        {...props}
      />
      <p className="mt-1 text-right text-sm" aria-live="off">
        {len}/{maxLength}
      </p>
    </div>
  );
}
