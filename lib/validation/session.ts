import { z } from "zod";

export const RestoreCodeSchema = z.object({
  code: z.string().trim().min(3, "Enter your 4 recovery words.").max(80, "That's too long."),
});

export const DeleteConfirmSchema = z.object({
  confirm: z.literal("DELETE", { error: "Type DELETE to confirm." }),
});
