import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const chat = vi.fn();
const getCached = vi.fn();
const putCached = vi.fn();
const checkBudget = vi.fn();

vi.mock("@/lib/ai/client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ai/client")>("@/lib/ai/client");
  return { ...actual, chat: (...a: unknown[]) => chat(...a) };
});
vi.mock("@/lib/db/queries/llmCache", () => ({
  getCached: (...a: unknown[]) => getCached(...a),
  putCached: (...a: unknown[]) => putCached(...a),
}));
vi.mock("@/lib/ai/budget", () => ({
  checkBudget: (...a: unknown[]) => checkBudget(...a),
  estimateTokens: () => 100,
  recordUsage: vi.fn(),
}));

import { LlmHttpError } from "@/lib/ai/client";
import { runLlm } from "@/lib/ai/llm";

const schema = z.object({ ok: z.boolean() });
const call = () => runLlm({ role: "writer", system: "s", user: "u", maxOut: 100, schema });
const reply = (content = '{"ok":true}') => ({
  content,
  tokensIn: 10,
  tokensOut: 5,
  remainingTokens: 1000,
  finishReason: "stop",
});

beforeEach(() => {
  vi.resetAllMocks();
  process.env.LLM_MODE = "live";
  process.env.LLM_PLANNER_MODEL = "m-20b";
  process.env.LLM_WRITER_MODEL = "m-120b";
  getCached.mockResolvedValue(null);
  checkBudget.mockResolvedValue(true);
});

describe("fallback ladder", () => {
  it("returns the primary model's answer and caches it", async () => {
    chat.mockResolvedValueOnce(reply());
    const r = await call();
    expect(r?.model).toBe("m-120b");
    expect(putCached).toHaveBeenCalledOnce();
  });
  it("falls back to the other model on 429 without retry-after", async () => {
    chat.mockRejectedValueOnce(new LlmHttpError(429, null, "limit")).mockResolvedValueOnce(reply());
    const r = await call();
    expect(r?.model).toBe("m-20b");
    expect(chat).toHaveBeenCalledTimes(2);
  });
  it("falls back on 5xx and timeouts", async () => {
    chat.mockRejectedValueOnce(new LlmHttpError(503, null, "down")).mockResolvedValueOnce(reply());
    expect((await call())?.model).toBe("m-20b");
    chat.mockReset();
    chat
      .mockRejectedValueOnce(new LlmHttpError(599, null, "timeout"))
      .mockResolvedValueOnce(reply());
    expect((await call())?.model).toBe("m-20b");
  });
  it("429 on both models returns null (rules mode)", async () => {
    chat.mockRejectedValue(new LlmHttpError(429, null, "limit"));
    expect(await call()).toBeNull();
    expect(chat).toHaveBeenCalledTimes(2);
  });
  it("waits and retries the same model when retry-after is 8 s or less", async () => {
    chat.mockRejectedValueOnce(new LlmHttpError(429, 10, "limit")).mockResolvedValueOnce(reply());
    const r = await call();
    expect(r?.model).toBe("m-120b");
    expect(chat).toHaveBeenCalledTimes(2);
  });
  it("does not wait when retry-after is over 8 s: moves to the other model at once", async () => {
    const t = Date.now();
    chat
      .mockRejectedValueOnce(new LlmHttpError(429, 20_000, "limit"))
      .mockResolvedValueOnce(reply());
    const r = await call();
    expect(r?.model).toBe("m-20b");
    expect(Date.now() - t).toBeLessThan(1000);
  });
  it("does not retry on auth errors", async () => {
    chat.mockRejectedValueOnce(new LlmHttpError(401, null, "bad key"));
    expect(await call()).toBeNull();
    expect(chat).toHaveBeenCalledTimes(1);
  });
  it("invalid JSON or schema mismatch goes to rules mode with no extra call", async () => {
    chat.mockResolvedValueOnce(reply("not json"));
    expect(await call()).toBeNull();
    chat.mockReset();
    chat.mockResolvedValueOnce(reply('{"ok":"yes"}'));
    expect(await call()).toBeNull();
    expect(chat).toHaveBeenCalledTimes(1);
  });
  it("skips a model the budget refuses", async () => {
    checkBudget.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    chat.mockResolvedValueOnce(reply());
    const r = await call();
    expect(r?.model).toBe("m-20b");
    expect(chat).toHaveBeenCalledOnce();
  });
  it("returns null when the budget refuses both models", async () => {
    checkBudget.mockResolvedValue(false);
    expect(await call()).toBeNull();
    expect(chat).not.toHaveBeenCalled();
  });
});

describe("cache and modes", () => {
  it("serves identical input from cache with no model call", async () => {
    getCached.mockResolvedValueOnce({ ok: true });
    const r = await call();
    expect(r?.cached).toBe(true);
    expect(chat).not.toHaveBeenCalled();
  });
  it("LLM_MODE=off never calls a model", async () => {
    process.env.LLM_MODE = "off";
    expect(await call()).toBeNull();
    expect(chat).not.toHaveBeenCalled();
  });
});
