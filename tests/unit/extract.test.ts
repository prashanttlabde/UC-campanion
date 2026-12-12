import { describe, expect, it } from "vitest";
import {
  parseAmount,
  parseCategory,
  parseDate,
  parseWarrantyDays,
  parseWorkDone,
} from "@/lib/ai/extract";

const TODAY = "2026-12-12";

describe("parseDate", () => {
  it.each([
    ["Service on 2026-12-02", "2026-12-02"],
    ["Booked for 02/12/2026", "2026-12-02"],
    ["done 2-12-26", "2026-12-02"],
    ["Date: 2 Dec 2026", "2026-12-02"],
    ["on 2nd December", "2026-12-02"],
    ["December 2, 2026", "2026-12-02"],
  ])("%s", (text, iso) => {
    expect(parseDate(text, TODAY)).toBe(iso);
  });
  it("uses the previous year for a year-less date that would be in the future", () => {
    expect(parseDate("on 20 Dec", TODAY)).toBe("2025-12-20");
  });
  it("rejects future, too-old and impossible dates", () => {
    expect(parseDate("on 2027-01-05", TODAY)).toBeNull();
    expect(parseDate("on 2020-01-05", TODAY)).toBeNull();
    expect(parseDate("on 31/02/2026", TODAY)).toBeNull();
    expect(parseDate("no date here", TODAY)).toBeNull();
  });
});

describe("parseWarrantyDays", () => {
  it.each([
    ["30 days warranty on repairs", 30],
    ["30-day warranty", 30],
    ["Warranty: 15 days", 15],
    ["guarantee valid for 45 days", 45],
  ])("%s", (text, n) => {
    expect(parseWarrantyDays(text)).toBe(n);
  });
  it("never guesses from months or years", () => {
    expect(parseWarrantyDays("3 months warranty")).toBeNull();
    expect(parseWarrantyDays("1 year warranty on parts")).toBeNull();
    expect(parseWarrantyDays("Gas refill done today")).toBeNull();
  });
});

describe("other fields", () => {
  it("amount", () => {
    expect(parseAmount("Paid ₹1,250 in cash")).toBe(1250);
    expect(parseAmount("Rs. 499.50 total")).toBe(499.5);
    expect(parseAmount("nothing")).toBeNull();
  });
  it("category", () => {
    expect(parseCategory("AC gas refill")).toBe("ac");
    expect(parseCategory("RO water purifier service")).toBe("water_purifier");
    expect(parseCategory("tap leak repair")).toBe("plumbing");
    expect(parseCategory("MCB replaced")).toBe("electrical");
    expect(parseCategory("washing machine repair")).toBe("appliance");
    expect(parseCategory("hello")).toBeNull();
  });
  it("work done from a labelled line only", () => {
    expect(parseWorkDone("Service: Gas refill and filter clean.\nAmount ₹900")).toBe(
      "Gas refill and filter clean",
    );
    expect(
      parseWorkDone("Work: gas refill and filter clean. 30 days warranty. Paid Rs. 1,200"),
    ).toBe("gas refill and filter clean");
    expect(parseWorkDone("see you soon")).toBeNull();
  });
});
