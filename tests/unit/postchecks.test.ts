import { describe, expect, it } from "vitest";
import { applyPostChecks, findNudge, stripPhones, stripUrls } from "@/lib/ai/postchecks";

const ctx = {
  allowedText:
    "AC phir se cooling nahi kar raha. Gas refill and filter clean. AC repair pages advertise up to 30 days warranty",
  allowedCategories: ["ac"],
  allowedUrls: ["https://www.urbancompany.com/ar/hyderabad-ac-repair"],
};

describe("stripPhones", () => {
  it("removes phone numbers in several formats", () => {
    expect(stripPhones("Call 9876543210 now")).toBe("Call now");
    expect(stripPhones("Call +91 98765 43210 now")).not.toMatch(/\d{4}/);
    expect(stripPhones("Call 1800-123-4567 or 022 2345 6789")).not.toMatch(/\d{3}/);
  });
  it("keeps ISO and dd-mm-yyyy dates while still removing phone numbers", () => {
    expect(stripPhones("Service on 2026-12-02 and cover until 2027-01-01.")).toBe(
      "Service on 2026-12-02 and cover until 2027-01-01.",
    );
    expect(stripPhones("Done on 02-12-2026, call 9876543210")).toBe("Done on 02-12-2026, call");
  });
  it("keeps short numbers and dates", () => {
    expect(stripPhones("20 days left until 1 Jan")).toBe("20 days left until 1 Jan");
  });
});

describe("stripUrls", () => {
  it("keeps policy-fact URLs and removes others", () => {
    const keep = "See https://www.urbancompany.com/ar/hyderabad-ac-repair for details";
    expect(stripUrls(keep, ctx.allowedUrls)).toBe(keep);
    expect(stripUrls("Visit https://evil.example/x or www.other.com/a now", ctx.allowedUrls)).toBe(
      "Visit or now",
    );
  });
});

describe("findNudge (no-nudge rule)", () => {
  it("blocks services the user never raised", () => {
    expect(findNudge("You could also try a plumber for the pipes.", ctx)).not.toBeNull();
    expect(findNudge("Consider a deep cleaning service.", ctx)).not.toBeNull();
    expect(findNudge("A salon visit might help.", ctx)).not.toBeNull();
  });
  it("allows the category the user raised", () => {
    expect(findNudge("Say the AC stopped cooling again.", ctx)).toBeNull();
  });
  it("allows a term the user wrote themselves", () => {
    const c = { ...ctx, allowedCategories: [], allowedText: "my geyser is leaking" };
    expect(findNudge("Switch off the geyser.", c)).toBeNull();
  });
  it("blocks discounts, offers, memberships and booking prompts", () => {
    for (const s of [
      "Ask about a discount.",
      "Try our membership plan.",
      "Book again for 20% off.",
      "Look for a coupon.",
      "Upgrade to premium.",
    ]) {
      expect(findNudge(s, ctx), s).not.toBeNull();
    }
  });
  it("leaves ordinary steps alone", () => {
    expect(findNudge("Open the booking in the app and choose Help.", ctx)).toBeNull();
  });
});

describe("applyPostChecks", () => {
  it("drops offending lines, cleans the rest, and reports what it blocked", () => {
    const out = applyPostChecks(
      {
        steps: [
          "Open the booking in the app and choose Help.",
          "Also book a plumber.",
          "Call 9876543210 for help.",
        ],
        samePro: "Ask for Ramesh by name.",
        summary: "My AC stopped cooling again. Maybe a salon can help. Please call 9876543210.",
      },
      ctx,
    );
    expect(out.steps).toEqual(["Open the booking in the app and choose Help.", "Call for help."]);
    expect(out.samePro).toBe("Ask for Ramesh by name.");
    expect(out.summary).toBe("My AC stopped cooling again. Please call.");
    expect(out.blocked.length).toBe(2);
  });
});
