import Link from "next/link";
import { ConceptBanner } from "@/components/shell/ConceptBanner";
import { copy } from "@/lib/copy";

export function PublicFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-surface">
      <ConceptBanner />
      <div className="mx-auto min-h-[calc(100dvh-28px)] max-w-xl bg-page px-5 py-8">
        {children}
        <footer className="mt-12 space-y-2 border-t border-line pt-6 text-sm text-muted">
          <p>{copy.independence}</p>
          <nav aria-label="Footer" className="flex gap-4">
            <Link href="/about" className="underline">
              About
            </Link>
            <Link href="/privacy" className="underline">
              Privacy
            </Link>
            <Link href="/" className="underline">
              Home
            </Link>
          </nav>
        </footer>
      </div>
    </div>
  );
}
