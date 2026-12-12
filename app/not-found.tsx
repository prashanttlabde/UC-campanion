import Link from "next/link";
import { PublicFrame } from "@/components/public/PublicFrame";
import { buttonClass } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <PublicFrame>
      <main className="space-y-4">
        <h1 className="text-[28px] font-bold leading-[34px]">We couldn&apos;t find that page</h1>
        <p>The link may be old, or the item was deleted.</p>
        <Link href="/app/cover" className={buttonClass("primary")}>
          Go to My Cover
        </Link>
      </main>
    </PublicFrame>
  );
}
