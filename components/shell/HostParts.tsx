"use client";
import {
  Brush,
  LayoutGrid,
  Search,
  Scissors,
  Sparkles,
  UserRound,
  Wrench,
  AirVent,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { copy } from "@/lib/copy";

export function SearchPill() {
  const { toast } = useToast();
  return (
    <button
      type="button"
      onClick={() => toast(copy.toastSearch)}
      className="flex min-h-12 w-full items-center gap-3 rounded-full bg-white px-4 text-left text-base text-muted"
    >
      <Search size={20} strokeWidth={1.75} aria-hidden="true" />
      Search for a service
    </button>
  );
}

export function AvatarButton() {
  return (
    <button
      type="button"
      aria-label="Profile (not part of this concept)"
      className="flex h-12 w-12 items-center justify-center rounded-full bg-white/20 text-white"
    >
      <UserRound size={24} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

const TILES = [
  { label: "Salon", Icon: Scissors },
  { label: "Cleaning", Icon: Sparkles },
  { label: "AC & appliance repair", Icon: AirVent },
  { label: "Electrician & plumber", Icon: Wrench },
  { label: "Painting", Icon: Brush },
  { label: "All services", Icon: LayoutGrid },
] as const;

export function CategoryGrid() {
  const { toast } = useToast();
  return (
    <ul className="grid grid-cols-3 gap-3">
      {TILES.map(({ label, Icon }) => (
        <li key={label}>
          <button
            type="button"
            onClick={() => toast(copy.toastBooking)}
            className="flex min-h-28 w-full flex-col items-center gap-2 rounded-tile border border-line bg-card p-3 text-center"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Icon size={26} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="text-sm font-medium leading-5 text-ink">{label}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
