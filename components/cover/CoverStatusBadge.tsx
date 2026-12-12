import { Badge } from "@/components/ui/Badge";
import { formatDay, type CoverResult } from "@/lib/cover";

/** Small cover badge: words plus icon, never colour alone. */
export function CoverStatusBadge({ cover }: { cover: CoverResult }) {
  if (cover.status === "inside" && cover.daysLeft !== null) {
    return (
      <Badge tone="active">
        {cover.daysLeft === 0 ? "Ends today" : `Active · ${cover.daysLeft} days left`}
      </Badge>
    );
  }
  if (cover.status === "outside" && cover.endsOn) {
    return <Badge tone="ended">Ended on {formatDay(cover.endsOn)}</Badge>;
  }
  return <Badge tone="unknown">Cover unknown</Badge>;
}
