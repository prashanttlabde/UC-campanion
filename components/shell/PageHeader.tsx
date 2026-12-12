import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function BackHeader({ title, href }: { title: string; href: string }) {
  return (
    <header className="flex items-center gap-2 border-b border-line px-2 py-2">
      <Link
        href={href}
        aria-label="Back"
        className="flex h-12 w-12 items-center justify-center rounded-full text-ink"
      >
        <ArrowLeft size={24} strokeWidth={1.75} aria-hidden="true" />
      </Link>
      <h1 className="text-xl font-semibold leading-7">{title}</h1>
    </header>
  );
}
