/**
 * Code-level guardrails applied to every model-written answer (pure, unit-tested).
 * - phone numbers are removed
 * - URLs not in policy_facts are removed
 * - sentences that name a service or category the user didn't raise are dropped (no-nudge)
 * - sentences about discounts, offers or memberships are dropped
 */

/** Terms that would amount to naming a service. Key = category the term belongs to. */
const SERVICE_TERMS: Record<string, RegExp> = {
  ac: /\b(ac|a\/c|air[- ]?conditioner|air[- ]?conditioning|ac service|ac repair)\b/i,
  plumbing: /\b(plumb\w*|pipe fitting|tap repair|bathroom fitting)\b/i,
  electrical: /\b(electrician|electrical|wiring|electric work)\b/i,
  salon: /\b(salon|haircut|hair ?cut|facial|waxing|manicure|pedicure|massage|spa|beauty)\b/i,
  cleaning:
    /\b(deep[- ]?clean\w*|home[- ]?clean\w*|sofa clean\w*|bathroom clean\w*|kitchen clean\w*|cleaning service|house ?keeping|maid)\b/i,
  water_purifier: /\b(water purifier|purifier|ro (?:service|repair)|ro)\b/i,
  appliance:
    /\b(washing machine|refrigerator|fridge|microwave|geyser|chimney|dishwasher|television|tv repair)\b/i,
  other:
    /\b(pest control|painting|painter|carpent\w*|packers|movers|laundry|car wash|massage chair)\b/i,
};

const COMMERCIAL =
  /\b(discount|coupon|promo(?:tion)?|offer|membership|subscribe|subscription|upgrade|premium|amc|annual maintenance|best price|cheaper|cheapest|deal|cashback|book (?:a|an|another|again|now)|buy|purchase)\b/i;

export type NudgeCtx = {
  /** Everything the user typed or saved that makes a term acceptable: issue text, work done, parts, labels, policy facts. */
  allowedText: string;
  /** Categories the user has actually raised (linked service, its appliance). */
  allowedCategories: string[];
  allowedUrls: string[];
};

const DATE_LIKE = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})\b/g;

export function stripPhones(s: string): string {
  // Dates must survive: protect them first so "2026-12-02" is never read as a phone number.
  const dates: string[] = [];
  const protectedText = s.replace(DATE_LIKE, (m) => {
    dates.push(m);
    return `\u0000${dates.length - 1}\u0000`;
  });
  return protectedText
    .replace(/(?:\+\s?\d{1,3}[\s-]?)?(?:\(?\d{2,5}\)?[\s-]?){2,4}\d{2,5}/g, (m) =>
      m.replace(/\D/g, "").length >= 8 ? "" : m,
    )
    .replace(/\u0000(\d+)\u0000/g, (_, i: string) => dates[Number(i)] ?? "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();
}

export function stripUrls(s: string, allowed: string[]): string {
  return s
    .replace(/(?:https?:\/\/|www\.)[^\s)>\]"']+/gi, (m) => {
      const clean = m.replace(/[.,;:!?]+$/, "");
      const ok = allowed.some((a) => a === clean || a.startsWith(clean) || clean.startsWith(a));
      return ok ? m : "";
    })
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Returns the offending term if the sentence names a service the user didn't raise, else null. */
export function findNudge(sentence: string, ctx: NudgeCtx): string | null {
  const commercial = sentence.match(COMMERCIAL);
  if (commercial) return commercial[0];
  const allowed = ctx.allowedText.toLowerCase();
  for (const [category, re] of Object.entries(SERVICE_TERMS)) {
    const m = sentence.match(re);
    if (!m) continue;
    if (ctx.allowedCategories.includes(category)) continue;
    if (re.test(allowed)) continue; // user's own words use this term
    return m[0];
  }
  return null;
}

function splitSentences(text: string): string[] {
  return (
    text
      .match(/[^.!?\n]+[.!?]*/g)
      ?.map((x) => x.trim())
      .filter(Boolean) ?? []
  );
}

export type Checked = {
  steps: string[];
  samePro: string | null;
  summary: string;
  blocked: string[];
};

export function sanitizeText(s: string, ctx: NudgeCtx): string {
  return stripPhones(stripUrls(s, ctx.allowedUrls));
}

export function applyPostChecks(
  input: { steps: string[]; samePro: string | null; summary: string },
  ctx: NudgeCtx,
): Checked {
  const blocked: string[] = [];

  const keepLine = (line: string): string | null => {
    const clean = sanitizeText(line, ctx);
    if (!clean) return null;
    const bad = findNudge(clean, ctx);
    if (bad) {
      blocked.push(bad);
      return null;
    }
    return clean;
  };

  const steps = input.steps.map(keepLine).filter((x): x is string => Boolean(x));
  const samePro = input.samePro ? keepLine(input.samePro) : null;
  const summary = splitSentences(sanitizeText(input.summary, ctx))
    .filter((sentence) => {
      const bad = findNudge(sentence, ctx);
      if (bad) blocked.push(bad);
      return !bad;
    })
    .join(" ");

  return { steps, samePro, summary, blocked };
}
