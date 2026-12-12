import { describe, expect, it } from "vitest";
import { classifyByRules, detectRefusal } from "@/lib/ai/rules/keywords";
import { planForToday } from "@/lib/ai/safety";
import { applyGuardrails } from "@/lib/ai/orchestrator";
import { refusalSteps, stepsFor, summaryFor } from "@/lib/ai/rules/templates";

const CASES: Array<[string, string]> = [
  ["AC phir se cooling nahi kar raha", "fault_came_back"],
  ["The AC is not cooling again after the repair", "fault_came_back"],
  ["fir se same problem aa gayi", "fault_came_back"],
  ["The plumber didn't show up", "cancellation_or_no_show"],
  ["technician nahi aaya", "cancellation_or_no_show"],
  ["booking was cancelled at the last minute", "cancellation_or_no_show"],
  ["They scratched my wall and broke the tile", "damage"],
  ["mera basin toot gaya", "damage"],
  ["Charged extra for a part", "charge_or_price_question"],
  ["bill me zyada paise liye", "charge_or_price_question"],
  ["kaam adhura chhod diya", "incomplete_or_poor_work"],
  ["work was not finished properly", "incomplete_or_poor_work"],
  ["फिर से पानी टपक रहा है", "fault_came_back"],
  ["वो नहीं आया", "cancellation_or_no_show"],
  ["I want to know about my warranty", "other"],
];

describe("keyword classifier", () => {
  it.each(CASES)("%s -> %s", (text, expected) => {
    expect(classifyByRules(text)).toBe(expected);
  });
});

describe("refusals", () => {
  it.each([
    ["Mere liye plumber book kar do", "book_or_contact"],
    ["book a plumber for me", "book_or_contact"],
    ["please call them and complain", "book_or_contact"],
    ["which service should I get?", "recommendation"],
    ["kaun si service lena chahiye", "recommendation"],
  ])("%s", (text, reason) => {
    expect(detectRefusal(text)).toBe(reason);
  });
  it("does not refuse ordinary problems", () => {
    expect(detectRefusal("AC phir se cooling nahi kar raha")).toBeNull();
    expect(detectRefusal("the booking was cancelled")).toBeNull();
  });
  it("refusal text never recommends a service", () => {
    for (const r of ["book_or_contact", "recommendation", "pricing"] as const) {
      const { intro, steps } = refusalSteps(r);
      expect([intro, ...steps].join(" ")).not.toMatch(
        /plumber|ac service|salon|electrician|cleaning/i,
      );
    }
  });
});

describe("guardrails override the planner", () => {
  it("forces check_cover when a service is linked", () => {
    const r = applyGuardrails([], { hasService: true, urgent: false, issueType: "other" });
    expect(r.tools).toContain("check_cover");
    expect(r.overrides).toContain("force_check_cover");
  });
  it("drops plan_for_today unless urgent", () => {
    const r = applyGuardrails(["plan_for_today"], {
      hasService: false,
      urgent: false,
      issueType: "other",
    });
    expect(r.tools).not.toContain("plan_for_today");
    expect(r.overrides).toContain("drop_plan_for_today");
  });
  it("adds plan_for_today when urgent", () => {
    expect(
      applyGuardrails([], { hasService: false, urgent: true, issueType: "other" }).tools,
    ).toContain("plan_for_today");
  });
  it("forces policy lookup for fault_came_back and damage", () => {
    for (const issueType of ["fault_came_back", "damage"] as const) {
      expect(applyGuardrails([], { hasService: false, urgent: false, issueType }).tools).toContain(
        "lookup_public_policy",
      );
    }
  });
  it("leaves a correct plan untouched", () => {
    const r = applyGuardrails(["check_cover", "lookup_public_policy"], {
      hasService: true,
      urgent: false,
      issueType: "fault_came_back",
    });
    expect(r.overrides).toEqual([]);
  });
});

describe("safety steps and templates", () => {
  it("are fixed generic lists with no numbers or providers", () => {
    for (const [cat, text] of [
      ["plumbing", "leak"],
      ["electrical", ""],
      ["ac", ""],
      [null, "pani tapak raha"],
      ["other", ""],
    ] as const) {
      const steps = planForToday(cat, text);
      expect(steps.length).toBeGreaterThanOrEqual(3);
      expect(steps.join(" ")).not.toMatch(/\d{3}|http/);
    }
    expect(planForToday("plumbing", "leak").join(" ")).toMatch(/water valve/i);
  });
  it("templates give 3-5 steps and a summary of 120 words or fewer", () => {
    const ctx = {
      issueType: "fault_came_back" as const,
      coverStatus: "inside" as const,
      daysLeft: 20,
      endsOn: "2027-01-01",
      serviceDate: "2026-12-02",
      category: "ac",
      proName: "Ramesh",
      maskedText: "AC phir se cooling nahi kar raha",
      wantsSamePro: true,
    };
    const steps = stepsFor(ctx);
    expect(steps.length).toBeGreaterThanOrEqual(3);
    expect(steps.length).toBeLessThanOrEqual(5);
    expect(steps.join(" ")).toContain("20 days left");
    const sum = summaryFor(ctx);
    expect(sum.split(/\s+/).length).toBeLessThanOrEqual(120);
    expect(sum).toContain("Ramesh");
    expect(sum).not.toMatch(/\d{8,}/);
  });
});
