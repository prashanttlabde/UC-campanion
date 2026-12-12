import Link from "next/link";
import { copy } from "@/lib/copy";
import { buttonClass } from "@/components/ui/Button";

export default function HostPlaceholder() {
  return (
    <main className="flex min-h-[70dvh] items-center justify-center px-4">
      <div className="w-full space-y-3 rounded-card border border-line bg-card p-6 text-center">
        <p className="text-base">
          {copy.hostPlaceholder} Try <strong>My Cover</strong> →
        </p>
        <Link href="/app/cover" className={buttonClass("primary")}>
          Open My Cover
        </Link>
      </div>
    </main>
  );
}
