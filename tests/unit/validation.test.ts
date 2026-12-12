import { describe, expect, it } from "vitest";
import { addDays, istToday } from "@/lib/cover";
import { NoteInputSchema, ServiceInputSchema } from "@/lib/validation/service";
import { RestoreCodeSchema } from "@/lib/validation/session";

const base = {
  category: "ac",
  applianceLabel: "Bedroom AC",
  serviceDate: istToday(),
  workDone: "Gas refill",
  warrantyDays: 30,
};

describe("ServiceInputSchema", () => {
  it("accepts a minimal valid service", () => {
    expect(ServiceInputSchema.safeParse(base).success).toBe(true);
  });
  it("accepts unknown warranty (null)", () => {
    expect(ServiceInputSchema.safeParse({ ...base, warrantyDays: null }).success).toBe(true);
  });
  it("rejects future dates and dates over 2 years back", () => {
    expect(
      ServiceInputSchema.safeParse({ ...base, serviceDate: addDays(istToday(), 1) }).success,
    ).toBe(false);
    expect(
      ServiceInputSchema.safeParse({ ...base, serviceDate: addDays(istToday(), -731) }).success,
    ).toBe(false);
    expect(
      ServiceInputSchema.safeParse({ ...base, serviceDate: addDays(istToday(), -730) }).success,
    ).toBe(true);
  });
  it("rejects bad dates", () => {
    expect(ServiceInputSchema.safeParse({ ...base, serviceDate: "2026-02-31" }).success).toBe(
      false,
    );
    expect(ServiceInputSchema.safeParse({ ...base, serviceDate: "yesterday" }).success).toBe(false);
  });
  it("enforces length limits", () => {
    expect(ServiceInputSchema.safeParse({ ...base, workDone: "x".repeat(501) }).success).toBe(
      false,
    );
    expect(ServiceInputSchema.safeParse({ ...base, parts: "x".repeat(201) }).success).toBe(false);
    expect(ServiceInputSchema.safeParse({ ...base, applianceLabel: "x".repeat(41) }).success).toBe(
      false,
    );
  });
  it("pro first name: letters only, max 30, blank allowed", () => {
    expect(ServiceInputSchema.safeParse({ ...base, proFirstName: "Ramesh" }).success).toBe(true);
    expect(ServiceInputSchema.safeParse({ ...base, proFirstName: "" }).success).toBe(true);
    expect(ServiceInputSchema.safeParse({ ...base, proFirstName: "Ramesh9" }).success).toBe(false);
    expect(ServiceInputSchema.safeParse({ ...base, proFirstName: "Ram Kumar" }).success).toBe(
      false,
    );
    expect(ServiceInputSchema.safeParse({ ...base, proFirstName: "a".repeat(31) }).success).toBe(
      false,
    );
    expect(ServiceInputSchema.safeParse({ ...base, proFirstName: "रमेश" }).success).toBe(true);
  });
  it("needs an appliance or area", () => {
    const { applianceLabel: _l, ...rest } = base;
    void _l;
    expect(ServiceInputSchema.safeParse(rest).success).toBe(false);
  });
  it("validates amount and warranty numbers", () => {
    expect(ServiceInputSchema.safeParse({ ...base, amountPaid: -1 }).success).toBe(false);
    expect(ServiceInputSchema.safeParse({ ...base, warrantyDays: 1.5 }).success).toBe(false);
    expect(ServiceInputSchema.safeParse({ ...base, warrantyDays: -2 }).success).toBe(false);
    expect(ServiceInputSchema.safeParse({ ...base, category: "plumber" }).success).toBe(false);
  });
});

describe("other schemas", () => {
  it("notes max 300", () => {
    const id = "123e4567-e89b-42d3-a456-426614174000";
    expect(NoteInputSchema.safeParse({ applianceId: id, body: "ok" }).success).toBe(true);
    expect(NoteInputSchema.safeParse({ applianceId: id, body: "x".repeat(301) }).success).toBe(
      false,
    );
    expect(NoteInputSchema.safeParse({ applianceId: id, body: "  " }).success).toBe(false);
  });
  it("restore code bounds", () => {
    expect(RestoreCodeSchema.safeParse({ code: "a b c d" }).success).toBe(true);
    expect(RestoreCodeSchema.safeParse({ code: "" }).success).toBe(false);
  });
});
