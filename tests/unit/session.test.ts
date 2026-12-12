import { describe, expect, it } from "vitest";
import {
  LAST_SEEN_REFRESH_MS,
  hashToken,
  newToken,
  shouldTouch,
} from "@/lib/session/token";
import { CODE_WORDS, generateCode, hashCode, normalizeCode } from "@/lib/session/recovery";
import { WORDS } from "@/lib/session/wordlist";
import { windowStartFor, rateLimitKey } from "@/lib/ratelimit";
import { isSameOrigin } from "@/lib/security/origin";

describe("session token", () => {
  it("makes unique, unguessable tokens", () => {
    const a = newToken();
    expect(a).not.toBe(newToken());
    expect(a.length).toBeGreaterThanOrEqual(43);
  });
  it("hashes to a stable SHA-256 hex digest that differs from the token", () => {
    const t = "abc";
    expect(hashToken(t)).toBe(hashToken(t));
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(t)).not.toBe(t);
    expect(hashToken(t)).not.toBe(hashToken("abd"));
    // known SHA-256("abc")
    expect(hashToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
  it("refreshes last_seen at most once an hour", () => {
    const now = new Date("2026-12-12T10:00:00Z");
    expect(shouldTouch(new Date(now.getTime() - LAST_SEEN_REFRESH_MS + 1000), now)).toBe(false);
    expect(shouldTouch(new Date(now.getTime() - LAST_SEEN_REFRESH_MS), now)).toBe(true);
  });
});

describe("recovery code", () => {
  it("has a unique word list", () => {
    expect(new Set(WORDS).size).toBe(WORDS.length);
    expect(WORDS.length).toBeGreaterThanOrEqual(200);
  });
  it("generates 4 known words", () => {
    const words = generateCode().split(" ");
    expect(words).toHaveLength(CODE_WORDS);
    words.forEach((w) => expect(WORDS).toContain(w));
  });
  it("normalizes case and separators, rejects bad codes", () => {
    const [a, b, c, d] = [WORDS[0], WORDS[1], WORDS[2], WORDS[3]];
    expect(normalizeCode(`${a.toUpperCase()}-${b}, ${c}  ${d}`)).toBe(`${a} ${b} ${c} ${d}`);
    expect(normalizeCode(`${a} ${b} ${c}`)).toBeNull();
    expect(normalizeCode(`${a} ${b} ${c} notaword`)).toBeNull();
  });
  it("hashes deterministically with the pepper and differs per code or pepper", () => {
    const h = hashCode("a b c d", "p1");
    expect(h).toBe(hashCode("a b c d", "p1"));
    expect(h).not.toBe(hashCode("a b c e", "p1"));
    expect(h).not.toBe(hashCode("a b c d", "p2"));
    expect(() => hashCode("a b c d", "")).toThrow();
  });
});

describe("rate limit helpers", () => {
  it("floors to the window", () => {
    const d = windowStartFor(new Date("2026-12-12T10:07:31Z"), 600);
    expect(d.toISOString()).toBe("2026-12-12T10:00:00.000Z");
  });
  it("keys differ by ip, route and workspace, and never contain the raw ip", () => {
    const k = rateLimitKey("1.2.3.4", "agent", "ws1");
    expect(k).not.toContain("1.2.3.4");
    expect(k).not.toBe(rateLimitKey("1.2.3.5", "agent", "ws1"));
    expect(k).not.toBe(rateLimitKey("1.2.3.4", "extract", "ws1"));
    expect(k).not.toBe(rateLimitKey("1.2.3.4", "agent", "ws2"));
  });
});

describe("origin check", () => {
  const req = (h: Record<string, string>) => new Request("https://app.test/api/x", { headers: h });
  it("accepts matching origin and rejects others", () => {
    expect(isSameOrigin(req({ origin: "https://app.test", host: "app.test" }))).toBe(true);
    expect(isSameOrigin(req({ origin: "https://evil.test", host: "app.test" }))).toBe(false);
    expect(isSameOrigin(req({ origin: "not a url", host: "app.test" }))).toBe(false);
  });
});
