import type { IssueType } from "@/lib/validation/enums";

/** Keyword classifier for rules mode (English, Hindi, Hinglish). No LLM. */
const LISTS: Array<[IssueType, RegExp]> = [
  [
    "cancellation_or_no_show",
    /\b(cancel(?:l?ed|led)?|no[- ]?show|didn'?t (?:come|show|turn up|arrive)|did not (?:come|show|arrive)|never (?:came|arrived|showed)|nahi?n? aaya|nahi? aaye|nahi? aayi|aaya hi nahi|late cancel|last[- ]minute|cancel kar)\b|रद्द|नहीं आया|नहीं आए/i,
  ],
  [
    "damage",
    /\b(damag\w*|broke(?:n)?|crack(?:ed)?|scratch\w*|dent(?:ed)?|toot\w*|tut(?: gaya| gayi)?|tuta|nuks[a]+n|spoil\w*|ruined|burnt|jal gaya)\b|टूट|नुकसान|खराब कर/i,
  ],
  [
    "charge_or_price_question",
    /\b(charge[ds]?|extra (?:money|paisa|paise|amount|charge)|price|pricing|paise|paisa|rupee\w*|rs\.?|bill|refund|cost|overcharg\w*|zyada|kitna|amount|invoice)\b|₹|पैसे|ज्यादा/i,
  ],
  [
    "fault_came_back",
    /\b(phir se|fir se|phir|dobara|dubara|wapas|again|came back|comes back|same (?:problem|issue|fault)|still (?:not|the same|leaking|broken)|abhi bhi|ab bhi|repeat(?:ed)?|recurr\w*)\b|फिर से|फिर|दोबारा|वापस|अभी भी/i,
  ],
  [
    "incomplete_or_poor_work",
    /\b(incomplete|not (?:fixed|done|finished|cleaned|repaired)|half[- ]?done|poor|bad (?:work|job|quality)|kharab (?:kaam|kiya)|theek nahi|thik nahi|adhura|adhoora|messy|left (?:early|without)|not working|nahi kiya)\b|ठीक नहीं|अधूरा|खराब काम/i,
  ],
];

export function classifyByRules(text: string): IssueType {
  for (const [type, re] of LISTS) if (re.test(text)) return type;
  return "other";
}

const BOOK_OR_CONTACT =
  /\b(book (?:a|an|the|me|karo|kar|kardo)|(?:mere liye|meri taraf se|for me)[^.]{0,40}\b(?:book|call|contact|message|arrange|bhej)|book kar ?do|book karo|call (?:them|him|her|karo|kar ?do)|contact (?:them|him|her|kar)|message (?:them|him|her|kar)|send (?:someone|a (?:plumber|technician|professional|electrician))|arrange (?:a|for)|schedule (?:a|an|my)|bhej do|bula do|bulao)\b/i;
const RECOMMENDATION =
  /\b(which service|what service|kaun ?si service|kya (?:lena|book)|recommend\w*|suggest\w*|should i (?:get|book|buy|take)|best service|konsi service)\b/i;

export type RefuseReason = "book_or_contact" | "recommendation" | "pricing" | null;

export function detectRefusal(text: string): RefuseReason {
  if (BOOK_OR_CONTACT.test(text)) return "book_or_contact";
  if (RECOMMENDATION.test(text)) return "recommendation";
  if (/\b(discount|coupon|membership|cheapest|negotiate|bargain)\b/i.test(text)) return "pricing";
  return null;
}

/** Wants the same person back. */
export const SAME_PERSON =
  /\b(same (?:person|pro|professional|technician|guy|man)|wahi|wohi|usi|usko|pehle wala|pichli baar wala)\b|वही|उसी/i;

/** Leak or water hints, for choosing safety steps. */
export const WATER_HINT =
  /\b(leak\w*|tapak\w*|tapk\w*|pani|paani|water|drip\w*|seep\w*|flood\w*|overflow\w*)\b|पानी|टपक/i;
