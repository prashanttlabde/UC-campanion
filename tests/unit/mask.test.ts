import { describe, expect, it } from "vitest";
import { MASK, containsSensitive, maskText } from "@/lib/privacy/mask";

describe("maskText: phone numbers", () => {
  it.each([
    "call me on 9876543210 please",
    "my number is 98765 43210",
    "98765-43210",
    "+91 98765 43210",
    "+919876543210",
    "0091 9876543210",
    "whatsapp 98 76 54 32 10",
  ])("masks %s", (s) => {
    const out = maskText(s);
    expect(out).toContain(MASK.phone);
    expect(out).not.toMatch(/\d{4}/);
  });

  it("masks a bare 10-digit number embedded in Hinglish", () => {
    expect(maskText("mera number 9876543210 hai")).toBe(`mera number ${MASK.phone} hai`);
  });
});

describe("maskText: other digit runs", () => {
  it("masks 6+ digit strings", () => {
    expect(maskText("pin 560001 area")).toBe(`pin ${MASK.digits} area`);
    expect(maskText("code 123456789")).toContain(MASK.digits);
  });
  it("keeps short numbers", () => {
    expect(maskText("30 days warranty, paid ₹450, 2 filters, 12345")).toBe(
      "30 days warranty, paid ₹450, 2 filters, 12345",
    );
  });
});

describe("maskText: emails", () => {
  it("masks emails", () => {
    expect(maskText("write to ravi.kumar+ac@example.co.in now")).toBe(`write to ${MASK.email} now`);
  });
});

describe("maskText: booking IDs", () => {
  it.each([
    "Booking ID: AB12CD34",
    "booking id AB12CD34",
    "Order no. 88a7",
    "Ref# X7Y8Z9",
    "booking number: 77-AA-991",
    "ID: 12ab34cd",
    "my id is UC1234567 ok",
    "BK-889900 done",
    "Request ID - 7f3a9c21d4",
  ])("masks %s", (s) => {
    const out = maskText(s);
    expect(out).toContain(MASK.id);
    expect(out).not.toMatch(/AB12CD34|88a7|X7Y8Z9|77-AA|12ab34cd|UC1234567|BK-889900|7f3a9c21d4/i);
  });
  it("masks mixed generated tokens", () => {
    expect(maskText("token a8f3k29x1q ok")).toBe(`token ${MASK.id} ok`);
  });
});

describe("maskText: things that must stay", () => {
  it("leaves Hindi and Hinglish text untouched", () => {
    const hi = "AC फिर से ठंडा नहीं कर रहा। AC phir se cooling nahi kar raha";
    expect(maskText(hi)).toBe(hi);
  });
  it("leaves ISO dates and normal sentences", () => {
    const s = "Service on 2026-12-02 at 10 am. Gas refill and filter clean.";
    expect(maskText(s)).toBe(s);
  });
  it("keeps a date next to a short number from looking like a phone", () => {
    expect(maskText("2026-12-12 10 30 15")).toBe("2026-12-12 10 30 15");
  });
  it("keeps dd-mm-yyyy dates and times next to numbers", () => {
    const s = "Booked 02-12-2026 10 30 am, 15/12/26 done";
    expect(maskText(s)).toBe(s);
  });
  it("handles empty strings", () => {
    expect(maskText("")).toBe("");
  });
  it("is idempotent", () => {
    const once = maskText("call 9876543210 or a@b.com, ID: AB12CD34");
    expect(maskText(once)).toBe(once);
  });
  it("masks several things in one string", () => {
    const out = maskText("Ramesh 9876543210 ramesh@x.com Booking ID: ZZ99XX11");
    expect(out).toBe(`Ramesh ${MASK.phone} ${MASK.email} ${MASK.id}`);
  });
});

describe("containsSensitive", () => {
  it("flags and clears", () => {
    expect(containsSensitive("call 9876543210")).toBe(true);
    expect(containsSensitive("AC repair done")).toBe(false);
  });
});
