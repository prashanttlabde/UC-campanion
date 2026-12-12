/**
 * Masks personal identifiers before free text is stored or sent to an LLM.
 * Pure and dependency-free so it can be unit-tested heavily.
 *
 * Masks: emails, booking-ID-like tokens, phone numbers (10+ digits, with
 * spaces/dashes/+91), and any other run of 6+ digits. Leaves ISO dates, short
 * numbers ("30 days", "₹450"), and Hindi/Devanagari text untouched.
 */
export const MASK = {
  email: "[email hidden]",
  phone: "[number hidden]",
  digits: "[number hidden]",
  id: "[id hidden]",
} as const;

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;

// "booking id: AB12CD34", "order no 99887", "ref# X7Y8Z9", "ID - 12ab34cd"
const LABELLED_ID =
  /\b(?:booking|order|ref(?:erence)?|request|ticket|job|service|txn|transaction|payment)\s*(?:id|no\.?|number|num|#)\s*[:#\-–]?\s*[A-Za-z0-9][A-Za-z0-9\-_/]{3,}/gi;
const BARE_ID_LABEL = /\b(?:id|ref)\s*[:#]\s*[A-Za-z0-9][A-Za-z0-9\-_/]{3,}/gi;

// Prefix letters plus 4+ digits: "UC1234567", "BK-889900", "AC_123456"
const PREFIXED_ID = /\b[A-Za-z]{1,6}[-_]?\d{4,}[A-Za-z0-9]*\b/g;
// Mixed alphanumeric tokens that look like generated IDs: "a8f3k29x1" (letters plus 3+ digits anywhere, 8+ long)
const MIXED_TOKEN = /\b(?=(?:[A-Za-z]*\d){3})(?=[A-Za-z0-9]*[A-Za-z])[A-Za-z0-9]{8,}\b/g;

// Digits optionally separated by single spaces or dashes, with optional +country prefix.
const PHONE_LIKE = /(?<![\d])(?:\+\d{1,3}[ -]?)?(?:\d[ -]?){9,}\d(?![\d])/g;
const LONG_DIGITS = /\d{6,}/g;

// ISO dates and dd-mm-yyyy / dd/mm/yy dates, protected so they never read as phone numbers
const ISO_DATE = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})\b/g;

export function maskText(input: string): string {
  if (!input) return input;
  // Protect ISO dates so "2026-12-12 10" never looks like a phone number.
  const dates: string[] = [];
  let s = input.replace(ISO_DATE, (m) => {
    dates.push(m);
    return `\u0000${dates.length - 1}\u0000`;
  });

  s = s.replace(EMAIL, MASK.email);
  s = s.replace(LABELLED_ID, MASK.id);
  s = s.replace(BARE_ID_LABEL, MASK.id);
  s = s.replace(PHONE_LIKE, (m) => (m.replace(/\D/g, "").length >= 10 ? MASK.phone : m));
  s = s.replace(PREFIXED_ID, MASK.id);
  s = s.replace(MIXED_TOKEN, MASK.id);
  s = s.replace(LONG_DIGITS, MASK.digits);

  return s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => dates[Number(i)] ?? "");
}

/** True when masking would change the text (used to warn the user). */
export function containsSensitive(input: string): boolean {
  return maskText(input) !== input;
}
