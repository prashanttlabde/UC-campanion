import { formatDay } from "@/lib/cover";
import type { CoverStatus, IssueType } from "@/lib/validation/enums";
import { CATEGORY_LABELS, type Category } from "@/lib/validation/enums";
import type { RefuseReason } from "./keywords";

export type TemplateCtx = {
  issueType: IssueType;
  coverStatus: CoverStatus;
  daysLeft: number | null;
  endsOn: string | null;
  serviceDate: string | null;
  category: string | null;
  proName: string | null;
  maskedText: string;
  wantsSamePro: boolean;
};

const OPEN_HELP = "Open the booking for this service in the app and choose Help.";
const PASTE =
  "Paste the case summary below into your message so you don't have to explain it again.";

function coverStep(c: TemplateCtx): string | null {
  if (!c.serviceDate) return null;
  if (c.coverStatus === "inside" && c.endsOn) {
    return c.daysLeft === 0
      ? `Mention that your service was on ${formatDay(c.serviceDate)} and today is the last day of the warranty window on your booking.`
      : `Mention that your service was on ${formatDay(c.serviceDate)} and you're still inside the warranty window (${c.daysLeft} days left, until ${formatDay(c.endsOn)}).`;
  }
  if (c.coverStatus === "outside" && c.endsOn) {
    return `Mention that your service was on ${formatDay(c.serviceDate)}. The warranty window you saved ended on ${formatDay(c.endsOn)}, so ask what can still be done.`;
  }
  return "Check what your booking shows for the warranty days. We don't have them saved.";
}

export function stepsFor(c: TemplateCtx): string[] {
  const cover = coverStep(c);
  const steps: string[] = [OPEN_HELP];
  switch (c.issueType) {
    case "fault_came_back":
      steps.push("Say that the same problem has come back after the service.");
      if (cover) steps.push(cover);
      break;
    case "cancellation_or_no_show":
      steps.push(
        "Say what happened: the visit was cancelled or the professional didn't arrive. Add the date and time shown on your booking.",
      );
      steps.push("Ask for the current status of this booking.");
      break;
    case "incomplete_or_poor_work":
      steps.push("Say which part of the work is incomplete or not right.");
      steps.push("Take clear photos of the work as it is now and keep them ready.");
      if (cover) steps.push(cover);
      break;
    case "damage":
      steps.push("Take clear photos of the damage and keep them ready.");
      steps.push("Say what was damaged and when you noticed it.");
      break;
    case "charge_or_price_question":
      steps.push(
        "Keep your booking's price details open and say which charge you are asking about.",
      );
      steps.push("Ask for an explanation of that charge.");
      break;
    default:
      steps.push("Describe in one or two sentences what went wrong and when.");
      if (cover) steps.push(cover);
  }
  steps.push(PASTE);
  return steps.slice(0, 5);
}

export function samePro(name: string): { name: string; step: string } {
  return {
    name,
    step: `Ask for the same professional, ${name}: open the booking in the app and ask for them, or mention their name when you contact help.`,
  };
}

const ISSUE_LINE: Record<IssueType, string> = {
  fault_came_back: "the problem has come back after the service",
  cancellation_or_no_show: "the visit was cancelled or the professional did not arrive",
  incomplete_or_poor_work: "the work was not completed properly",
  damage: "something was damaged during the service",
  charge_or_price_question: "I have a question about a charge",
  other: "something went wrong with the service",
};

export function summaryFor(c: TemplateCtx): string {
  const cat = c.category ? (CATEGORY_LABELS[c.category as Category] ?? c.category) : null;
  const parts: string[] = [];
  parts.push(
    c.serviceDate
      ? `Hello, I'm writing about my ${cat ?? "home"} service on ${formatDay(c.serviceDate)}${c.proName ? `, done by ${c.proName}` : ""}.`
      : "Hello, I'm writing about a recent home service.",
  );
  parts.push(`I'm contacting you because ${ISSUE_LINE[c.issueType]}.`);
  const text = c.maskedText.replace(/\s+/g, " ").trim().slice(0, 200);
  if (text) parts.push(`In my words: "${text}".`);
  if (c.coverStatus === "inside" && c.endsOn) {
    parts.push(`By my records the warranty window runs until ${formatDay(c.endsOn)}.`);
  } else if (c.coverStatus === "outside" && c.endsOn) {
    parts.push(`By my records the warranty window ended on ${formatDay(c.endsOn)}.`);
  }
  if (c.issueType === "fault_came_back" && c.coverStatus === "inside") {
    parts.push("Could you please look at a revisit under the warranty on my booking?");
  } else if (c.issueType === "cancellation_or_no_show") {
    parts.push("Could you please tell me the status of this booking and what happens next?");
  } else {
    parts.push("Could you please help me with the next step?");
  }
  if (c.wantsSamePro && c.proName)
    parts.push(`If possible, I'd like the same professional, ${c.proName}.`);
  const words = parts.join(" ").split(/\s+/);
  return words.slice(0, 120).join(" ");
}

export function refusalSteps(reason: RefuseReason): { intro: string; steps: string[] } {
  const intro = "I can't book or contact anyone for you. Here's what you can do:";
  if (reason === "recommendation") {
    return {
      intro: "I can't recommend a service. Here's what you can do:",
      steps: [
        "Decide what you need and look at the options in the app yourself.",
        "If something went wrong with a service you already had, tell me about it and I'll help you with your next steps.",
        "Check what your booking shows for any cover that applies.",
      ],
    };
  }
  if (reason === "pricing") {
    return {
      intro: "I can't help with prices, discounts or offers. Here's what you can do:",
      steps: [
        "Check the price shown on your booking.",
        "If a charge looks wrong, open the booking in the app and choose Help.",
        "Tell me about it here and I'll help you word the message.",
      ],
    };
  }
  return {
    intro,
    steps: [
      "Open the app yourself and choose the service you need.",
      "For an existing booking, open it and choose Help.",
      "If something went wrong with a past service, tell me about it and I'll prepare a summary you can paste.",
    ],
  };
}
