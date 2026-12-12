import "server-only";
import { z } from "zod";
import { istToday } from "@/lib/cover";
import { maskText } from "@/lib/privacy/mask";
import { CATEGORIES } from "@/lib/validation/enums";
import { ServiceDateSchema } from "@/lib/validation/service";
import type { DraftService } from "@/lib/validation/case";
import { llmMode, runLlm } from "./llm";
import { prompt } from "./prompts";

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};
const pad = (n: number) => String(n).padStart(2, "0");

function validDate(y: number, m: number, d: number, today: string): string | null {
  const iso = `${y}-${pad(m)}-${pad(d)}`;
  return ServiceDateSchema.safeParse(iso).success && iso <= today ? iso : null;
}

/** Deterministic date parsing (India: day first). Year-less dates use the latest past occurrence. */
export function parseDate(text: string, today = istToday()): string | null {
  const year = Number(today.slice(0, 4));
  let m = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (m) return validDate(+m[1], +m[2], +m[3], today);
  m = text.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b/);
  if (m) return validDate(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1], today);
  m = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s*(\d{4})?\b/);
  if (m && MONTHS[m[2].slice(0, 3).toLowerCase()]) {
    const mo = MONTHS[m[2].slice(0, 3).toLowerCase()];
    if (m[3]) return validDate(+m[3], mo, +m[1], today);
    return validDate(year, mo, +m[1], today) ?? validDate(year - 1, mo, +m[1], today);
  }
  m = text.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?\b/);
  if (m && MONTHS[m[1].slice(0, 3).toLowerCase()]) {
    const mo = MONTHS[m[1].slice(0, 3).toLowerCase()];
    if (m[3]) return validDate(+m[3], mo, +m[2], today);
    return validDate(year, mo, +m[2], today) ?? validDate(year - 1, mo, +m[2], today);
  }
  return null;
}

/** Only an explicit "N days" of warranty or guarantee. Never inferred from months or years. */
export function parseWarrantyDays(text: string): number | null {
  const a = text.match(
    /\b(\d{1,3})\s*[- ]?\s*(?:days?|din)\s*(?:of\s+)?(?:service\s+|repair\s+)?(?:warranty|guarantee)/i,
  );
  const b = text.match(
    /\b(?:warranty|guarantee)\b[^.\n\d]{0,30}?(\d{1,3})\s*[- ]?\s*(?:days?|din)\b/i,
  );
  const n = a ? +a[1] : b ? +b[1] : null;
  return n !== null && n >= 0 && n <= 3650 ? n : null;
}

export function parseAmount(text: string): number | null {
  const m = text.match(/(?:₹|\brs\.?|\binr)\s*([\d,]+(?:\.\d{1,2})?)/i);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  return Number.isFinite(n) && n >= 0 && n <= 10_000_000 ? n : null;
}

export function parseCategory(text: string): string | null {
  const t = text.toLowerCase();
  if (/\b(water purifier|purifier|aquaguard|\bro\b)\b/.test(t)) return "water_purifier";
  if (/\b(ac|a\/c|air[- ]?condition\w*|split ac|window ac)\b/.test(t)) return "ac";
  if (/\b(plumb\w*|tap|leak\w*|pipe|flush|basin)\b/.test(t)) return "plumbing";
  if (/\b(electric\w*|wiring|switch|mcb|socket|fan regulator)\b/.test(t)) return "electrical";
  if (/\b(clean\w*|sanitis\w*|sanitiz\w*)\b/.test(t)) return "cleaning";
  if (/\b(salon|haircut|facial|waxing|manicure|pedicure|massage|spa)\b/.test(t)) return "salon";
  if (
    /\b(washing machine|fridge|refrigerator|microwave|geyser|chimney|dishwasher|\btv\b)\b/.test(t)
  )
    return "appliance";
  return null;
}

export function parseWorkDone(text: string): string | null {
  const m = text.match(
    /\b(?:service|work|job|issue|problem|repair)\s*(?:done|details|booked|type)?\s*[:\-]\s*([^\n]{5,200})/i,
  );
  if (!m) return null;
  // Keep the first sentence only, so warranty and amount text stay out of "work done".
  const first = m[1]
    .split(/\.\s/)[0]
    .trim()
    .replace(/[.\s]+$/, "");
  return first.length >= 3 ? first : null;
}

const LlmDraftSchema = z.object({
  category: z.string().nullish(),
  service_date: z.string().nullish(),
  work_done: z.string().nullish(),
  warranty_days: z.number().nullish(),
});

export type ExtractResult = { draft: DraftService; mode: "regex" | "llm"; fieldsFound: number };

/**
 * Pasted text is masked first. Regex handles what it can; the model (20b, small
 * budget) is asked only for fields still empty, only if the text is 40+ chars.
 * The raw text is never stored.
 */
export async function extractDraft(
  rawText: string,
  opts: { allowLlm: boolean },
): Promise<ExtractResult> {
  const text = maskText(rawText).slice(0, 2000);
  const draft: DraftService = {};
  const category = parseCategory(text);
  const date = parseDate(text);
  const work = parseWorkDone(text);
  const warranty = parseWarrantyDays(text);
  const amount = parseAmount(text);
  if (category) draft.category = category;
  if (date) draft.serviceDate = date;
  if (work) draft.workDone = work.slice(0, 500);
  if (warranty !== null) draft.warrantyDays = warranty;
  if (amount !== null) draft.amountPaid = amount;

  let mode: "regex" | "llm" = "regex";
  const missing =
    !draft.category || !draft.serviceDate || !draft.workDone || draft.warrantyDays === undefined;
  if (missing && opts.allowLlm && llmMode() !== "off" && text.length >= 40) {
    const r = await runLlm({
      role: "extract",
      system: prompt("extract"),
      user: JSON.stringify({
        text,
        missing: Object.entries({
          category: draft.category,
          service_date: draft.serviceDate,
          work_done: draft.workDone,
          warranty_days: draft.warrantyDays,
        })
          .filter(([, v]) => v === undefined)
          .map(([k]) => k),
      }),
      maxOut: 150,
      schema: LlmDraftSchema,
    });
    if (r) {
      mode = r.model === "mock" ? "regex" : "llm";
      const d = r.data;
      if (!draft.category && d.category && (CATEGORIES as readonly string[]).includes(d.category))
        draft.category = d.category;
      if (
        !draft.serviceDate &&
        d.service_date &&
        ServiceDateSchema.safeParse(d.service_date).success
      )
        draft.serviceDate = d.service_date;
      if (!draft.workDone && d.work_done) draft.workDone = d.work_done.trim().slice(0, 500);
      // Never guess warranty days: the number must literally appear in the text.
      if (
        draft.warrantyDays === undefined &&
        typeof d.warranty_days === "number" &&
        Number.isInteger(d.warranty_days) &&
        d.warranty_days >= 0 &&
        d.warranty_days <= 3650 &&
        new RegExp(`\\b${d.warranty_days}\\b`).test(text)
      ) {
        draft.warrantyDays = d.warranty_days;
      }
    }
  }
  const fieldsFound = Object.keys(draft).length;
  return { draft, mode, fieldsFound };
}
