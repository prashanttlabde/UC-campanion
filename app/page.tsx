import Link from "next/link";
import {
  ArrowRight,
  ClipboardList,
  FileText,
  LifeBuoy,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { PublicFrame } from "@/components/public/PublicFrame";
import { buttonClass } from "@/components/ui/Button";
import { copy } from "@/lib/copy";

const BENEFITS = [
  {
    Icon: ShieldCheck,
    title: "See your cover",
    body: "Know how many days of warranty are left on a repair you paid for.",
  },
  {
    Icon: FileText,
    title: "Keep your home's history",
    body: "Notes and past work for each appliance, ready to show the next professional.",
  },
  {
    Icon: LifeBuoy,
    title: "A clear path when it goes wrong",
    body: "Get ready-to-use next steps and a short summary you can paste when you ask for help.",
  },
];

export default function Landing() {
  return (
    <PublicFrame>
      <main className="space-y-10">
        <section className="space-y-4">
          <h1 className="text-[28px] font-bold leading-[34px]">{copy.brand}</h1>
          <p className="text-base">
            Your own record of home services: what was done, what&apos;s still covered, and what to
            do if something comes back. It doesn&apos;t book anything and it doesn&apos;t contact
            anyone.
          </p>
          <Link href="/app/cover" className={buttonClass("primary", "w-full sm:w-auto")}>
            Start
            <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" />
          </Link>
          <p className="text-sm text-muted">{copy.privacyNotice} No sign-up needed.</p>
        </section>

        <section aria-labelledby="benefits">
          <h2 id="benefits" className="sr-only">
            Benefits
          </h2>
          <ul className="space-y-3">
            {BENEFITS.map(({ Icon, title, body }) => (
              <li key={title} className="flex gap-3 rounded-card border border-line bg-card p-4">
                <Icon
                  size={24}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-base font-semibold">{title}</h3>
                  <p className="text-sm">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="how" aria-labelledby="how-title" className="space-y-3">
          <h2 id="how-title" className="text-xl font-semibold">
            How it works
          </h2>
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              {
                Icon: ClipboardList,
                t: "1. You log a service",
                b: "Type it in or paste your own confirmation text.",
              },
              {
                Icon: UserRound,
                t: "2. We show your cover",
                b: "Worked out from your date and warranty days.",
              },
              {
                Icon: LifeBuoy,
                t: "3. You get next steps",
                b: "A summary you copy and use yourself.",
              },
            ].map(({ Icon, t, b }) => (
              <li key={t} className="rounded-tile bg-surface p-3">
                <Icon
                  size={24}
                  strokeWidth={1.75}
                  className="mb-1 text-primary"
                  aria-hidden="true"
                />
                <p className="text-base font-semibold text-ink">{t}</p>
                <p className="text-sm">{b}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </PublicFrame>
  );
}
