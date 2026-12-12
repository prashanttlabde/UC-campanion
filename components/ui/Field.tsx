import { cn } from "@/lib/cn";

export const inputClass =
  "block w-full min-h-11 rounded-card border border-line bg-white px-3 py-2 text-base text-ink placeholder:text-body/60";

export function Field({
  label,
  htmlFor,
  hint,
  error,
  highlight,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  highlight?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", highlight && "-m-2 rounded-xl bg-primary-soft p-2")}>
      <label htmlFor={htmlFor} className="block text-base font-semibold text-ink">
        {label}
      </label>
      {hint ? (
        <p id={`${htmlFor}-hint`} className="text-sm">
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-sm font-semibold text-attention">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputClass, className)} {...props} />;
}
