import { ConceptBanner } from "./ConceptBanner";
import { BottomTabBar } from "./BottomTabBar";
import { copy } from "@/lib/copy";

/** Mobile column with banner. `tabs={false}` is used by full-screen pages. */
export function AppFrame({ children, tabs = true }: { children: React.ReactNode; tabs?: boolean }) {
  return (
    <div className="min-h-dvh bg-surface">
      <ConceptBanner />
      <p className="fixed left-8 top-24 hidden w-52 text-sm text-muted lg:block">
        {copy.desktopNote}
      </p>
      <div
        className={`mx-auto min-h-[calc(100dvh-28px)] w-full max-w-[430px] bg-page ${tabs ? "pb-[104px]" : ""}`}
      >
        {children}
      </div>
      {tabs ? <BottomTabBar /> : null}
    </div>
  );
}
