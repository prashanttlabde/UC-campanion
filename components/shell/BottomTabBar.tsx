"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { Box, Gift, House, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";

const TABS = [
  { href: "/app", label: copy.tabs.home, Icon: House, match: (p: string) => p === "/app" },
  {
    href: "/app/rewards",
    label: copy.tabs.rewards,
    Icon: Gift,
    match: (p: string) => p.startsWith("/app/rewards"),
  },
  {
    href: "/app/products",
    label: copy.tabs.products,
    Icon: Box,
    match: (p: string) => p.startsWith("/app/products"),
  },
  {
    href: "/app/cover",
    label: copy.tabs.cover,
    Icon: ShieldCheck,
    match: (p: string) => p.startsWith("/app/cover"),
  },
] as const;

const VISITED_KEY = "cc_visited_cover";
const EVENT = "cc-visited-change";

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
function readVisited(): boolean {
  try {
    return localStorage.getItem(VISITED_KEY) === "1";
  } catch {
    return true;
  }
}

export function BottomTabBar() {
  const pathname = usePathname();
  // Server snapshot is "visited" so the NEW pill never flashes in server HTML.
  const visited = useSyncExternalStore(subscribe, readVisited, () => true);
  const showNew = !visited;

  useEffect(() => {
    if (!pathname.startsWith("/app/cover")) return;
    try {
      localStorage.setItem(VISITED_KEY, "1");
      window.dispatchEvent(new Event(EVENT));
    } catch {
      // Storage unavailable: the pill simply stays hidden.
    }
  }, [pathname]);

  return (
    <nav
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-40 mx-auto w-[calc(100%-32px)] max-w-[398px]"
    >
      <ul className="pointer-events-auto grid h-[72px] grid-cols-4 rounded-tabbar bg-white/92 shadow-[0_8px_24px_rgba(20,33,61,0.12)] backdrop-blur">
        {TABS.map(({ href, label, Icon, match }) => {
          const active = match(pathname);
          const isCover = href === "/app/cover";
          return (
            <li key={href} className="relative">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full min-h-12 flex-col items-center justify-center gap-0.5 rounded-tabbar",
                  active ? "text-primary" : "text-muted",
                )}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 h-[3px] w-8 rounded-full bg-primary"
                  />
                ) : null}
                {isCover && showNew && !active ? (
                  <span className="absolute top-1 rounded-full bg-attention px-1.5 text-[10px] font-bold leading-4 text-white">
                    NEW
                  </span>
                ) : null}
                <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
                <span className="text-xs font-medium leading-4">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
