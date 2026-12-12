import { describe, expect, it } from "vitest";
import { budgetAllows, estimateTokens, minuteBucketFor } from "@/lib/ai/budget";
import { limits } from "@/lib/ai/limits";

const L = limits(); // tpm 8000, tpd 200000, rpm 30, rpd 1000, reserve 20000
const none = { tokens: 0, requests: 0 };

describe("budget guard", () => {
  it("allows a normal call", () => {
    expect(budgetAllows(none, none, 2000, L)).toBe(true);
  });
  it("skips a model at 85% of TPM", () => {
    // 85% of 8000 = 6800
    expect(budgetAllows({ tokens: 5100, requests: 2 }, none, 1800, L)).toBe(false);
    expect(budgetAllows({ tokens: 4900, requests: 2 }, none, 1800, L)).toBe(true);
  });
  it("skips when the daily total would eat the reserve or pass 90% of TPD", () => {
    // cap = min(180000, 200000 - 20000) = 180000
    expect(budgetAllows(none, { tokens: 178500, requests: 10 }, 2000, L)).toBe(false);
    expect(budgetAllows(none, { tokens: 100000, requests: 10 }, 2000, L)).toBe(true);
  });
  it("skips when requests are near the limit", () => {
    expect(budgetAllows({ tokens: 0, requests: 26 }, none, 100, L)).toBe(false); // 27 > 25.5
    expect(budgetAllows(none, { tokens: 0, requests: 900 }, 100, L)).toBe(false); // 901 > 900
  });
  it("estimates tokens as chars/4 plus the output cap", () => {
    expect(estimateTokens(4000, 450)).toBe(1450);
  });
  it("buckets by minute", () => {
    expect(minuteBucketFor(new Date("2026-12-12T10:07:31Z")).toISOString()).toBe(
      "2026-12-12T10:07:00.000Z",
    );
  });
});
