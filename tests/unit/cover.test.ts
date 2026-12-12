import { describe, expect, it } from "vitest";
import { addDays, computeCover, diffDays, formatDay, istToday } from "@/lib/cover";

// Noon IST on 12 Dec 2026 = 06:30 UTC
const NOW = new Date("2026-12-12T06:30:00Z");

describe("computeCover", () => {
  it("day 0 (service today): full window left", () => {
    expect(computeCover("2026-12-12", 30, NOW)).toEqual({
      status: "inside",
      daysLeft: 30,
      endsOn: "2027-01-11",
    });
  });
  it("10 days ago with 30 days: 20 left (acceptance case)", () => {
    const r = computeCover("2026-12-02", 30, NOW);
    expect(r.status).toBe("inside");
    expect(r.daysLeft).toBe(20);
  });
  it("last day: still inside with 0 left", () => {
    const r = computeCover("2026-11-12", 30, NOW);
    expect(r).toMatchObject({ status: "inside", daysLeft: 0, endsOn: "2026-12-12" });
  });
  it("day after: outside", () => {
    const r = computeCover("2026-11-11", 30, NOW);
    expect(r).toEqual({ status: "outside", daysLeft: null, endsOn: "2026-12-11" });
  });
  it("null warranty: unknown", () => {
    expect(computeCover("2026-12-02", null, NOW)).toEqual({
      status: "unknown",
      daysLeft: null,
      endsOn: null,
    });
  });
  it("0 warranty days: only the service day is inside", () => {
    expect(computeCover("2026-12-12", 0, NOW).status).toBe("inside");
    expect(computeCover("2026-12-11", 0, NOW).status).toBe("outside");
  });
  it("IST boundary: 18:29 UTC is still the old IST day, 18:30 UTC rolls over", () => {
    const before = new Date("2026-12-11T18:29:00Z");
    const after = new Date("2026-12-11T18:30:00Z");
    expect(istToday(before)).toBe("2026-12-11");
    expect(istToday(after)).toBe("2026-12-12");
    // service 2026-11-12, 30 days => last day 2026-12-12
    expect(computeCover("2026-11-12", 30, before).daysLeft).toBe(1);
    expect(computeCover("2026-11-12", 30, after).daysLeft).toBe(0);
  });
  it("handles month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(diffDays("2026-12-12", "2027-01-11")).toBe(30);
  });
});

describe("formatDay", () => {
  it("omits the year for the current year", () => {
    expect(formatDay("2026-12-02", NOW)).toBe("2 Dec");
    expect(formatDay("2027-01-11", NOW)).toBe("11 Jan 2027");
  });
});
