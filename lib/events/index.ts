import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { events } from "@/lib/db/schema";
import { EVENT_NAMES } from "@/lib/validation/enums";

/**
 * Event props may hold only booleans, numbers, or short enum-like strings
 * (lowercase snake_case). Free text can't pass this schema.
 */
export const EventPropsSchema = z.record(
  z.string().regex(/^[a-z_]{1,40}$/),
  z.union([z.boolean(), z.number().finite(), z.string().regex(/^[a-z0-9_]{1,40}$/)]),
);
export const EventNameSchema = z.enum(EVENT_NAMES);

export async function logEvent(
  workspaceId: string | null,
  name: (typeof EVENT_NAMES)[number],
  props: Record<string, boolean | number | string> = {},
): Promise<void> {
  if (process.env.EVAL_RUN === "1") return; // eval traffic is not product usage
  const parsedName = EventNameSchema.parse(name);
  const parsedProps = EventPropsSchema.parse(props);
  try {
    await db().insert(events).values({ workspaceId, name: parsedName, props: parsedProps });
  } catch {
    // Measurement must never break the product.
  }
}
