import { z } from "zod";

export const KNOWS_COVER = ["yes", "no", "not_sure"] as const;

export const ConfidenceInputSchema = z.object({
  phase: z.enum(["before", "after"]),
  knowsCover: z.enum(KNOWS_COVER),
  likelihood: z.number().int().min(1).max(5),
});
export type ConfidenceInput = z.infer<typeof ConfidenceInputSchema>;
