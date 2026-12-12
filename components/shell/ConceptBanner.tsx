import { copy } from "@/lib/copy";

/** Always visible, not dismissible. Wraps to two lines on narrow phones rather than truncating. */
export function ConceptBanner() {
  return (
    <div className="sticky top-0 z-50 flex min-h-7 items-center justify-center bg-ink px-3 py-1 text-center text-xs leading-4 text-white">
      <p>{copy.banner}</p>
    </div>
  );
}
