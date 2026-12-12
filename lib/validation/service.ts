import { z } from "zod";
import { addDays, istToday } from "@/lib/cover";
import { CategorySchema } from "./enums";

const optionalText = (max: number, msg: string) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z.string().trim().max(max, msg).optional(),
  );

export const ServiceDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the date of the service.")
  .refine((d) => {
    const t = new Date(`${d}T00:00:00Z`);
    return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
  }, "That date isn't valid.")
  .refine((d) => d <= istToday(), "The date can't be in the future.")
  .refine((d) => d >= addDays(istToday(), -730), "The date can't be more than 2 years back.");

export const ProFirstNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(30, "Keep it under 30 letters.")
  .regex(/^[\p{L}\p{M}]+$/u, "Letters only, first name only.");

export const ServiceInputSchema = z
  .object({
    category: CategorySchema,
    applianceId: z.uuid().nullable().optional(),
    applianceLabel: optionalText(40, "Keep the name under 40 characters."),
    serviceDate: ServiceDateSchema,
    workDone: z
      .string()
      .trim()
      .min(1, "Tell us what was done.")
      .max(500, "Keep it under 500 characters."),
    parts: optionalText(200, "Keep it under 200 characters."),
    amountPaid: z
      .number("Enter a number.")
      .min(0, "Amount can't be negative.")
      .max(10_000_000, "That amount looks too large.")
      .nullable()
      .optional(),
    warrantyDays: z
      .number("Enter a number of days, or choose Don't know.")
      .int("Use whole days.")
      .min(0, "Days can't be negative.")
      .max(3650, "That's more than 10 years. Check your booking.")
      .nullable(),
    proFirstName: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      ProFirstNameSchema.optional(),
    ),
    source: z.enum(["form", "paste"]).default("form"),
  })
  .refine((v) => Boolean(v.applianceId) || Boolean(v.applianceLabel), {
    path: ["applianceLabel"],
    message: "Pick or name the appliance or area.",
  });

export type ServiceInput = z.input<typeof ServiceInputSchema>;
export type ServiceParsed = z.output<typeof ServiceInputSchema>;

export const NoteInputSchema = z.object({
  applianceId: z.uuid(),
  body: z.string().trim().min(1, "Write a note first.").max(300, "Keep it under 300 characters."),
});

export const ApplianceInputSchema = z.object({
  label: z.string().trim().min(1, "Give it a name.").max(40, "Keep it under 40 characters."),
  category: CategorySchema,
});

export const IdSchema = z.uuid();
