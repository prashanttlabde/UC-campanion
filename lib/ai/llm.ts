import "server-only";
import { createHash } from "node:crypto";
import type { z } from "zod";
import { getCached, putCached } from "@/lib/db/queries/llmCache";
import { checkBudget, estimateTokens, recordUsage } from "./budget";
import { chat, LlmHttpError, parseJsonLoose } from "./client";
import { limits } from "./limits";
import { mockLlm } from "./mock";
import { PROMPT_VERSION } from "./prompts";

export type LlmRole = "planner" | "writer" | "extract";
export type LlmMode = "live" | "mock" | "off";

export function llmMode(): LlmMode {
  const m = process.env.LLM_MODE;
  return m === "mock" || m === "off" ? m : "live";
}

export function plannerModel(): string {
  return process.env.LLM_PLANNER_MODEL ?? "openai/gpt-oss-20b";
}
export function writerModel(): string {
  return process.env.LLM_WRITER_MODEL ?? "openai/gpt-oss-120b";
}

export type LlmOk<T> = {
  data: T;
  model: string;
  tokensIn: number;
  tokensOut: number;
  cached: boolean;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * One logical LLM call with the fallback ladder:
 * primary model, then the other gpt-oss model (once) on 429/5xx/timeouts, then null
 * (the caller drops to rules mode). Waits at most 8 s for a retry-after, and never
 * more than 10 s in total. Every attempt goes through the budget guard.
 */
export async function runLlm<T>(opts: {
  role: LlmRole;
  system: string;
  user: string;
  maxOut: number;
  schema: z.ZodType<T>;
}): Promise<LlmOk<T> | null> {
  const mode = llmMode();
  if (mode === "off") return null;

  if (mode === "mock") {
    const raw = mockLlm(opts.role, opts.user);
    const parsed = opts.schema.safeParse(raw);
    return parsed.success
      ? { data: parsed.data, model: "mock", tokensIn: 0, tokensOut: 0, cached: false }
      : null;
  }

  const order =
    opts.role === "writer" ? [writerModel(), plannerModel()] : [plannerModel(), writerModel()];
  const cacheKey = createHash("sha256")
    .update(`${order[0]}|${PROMPT_VERSION}|${opts.role}|${opts.system}|${opts.user}`)
    .digest("hex");

  try {
    const hit = await getCached(cacheKey);
    if (hit) {
      const parsed = opts.schema.safeParse(hit);
      if (parsed.success) {
        return { data: parsed.data, model: "cache", tokensIn: 0, tokensOut: 0, cached: true };
      }
    }
  } catch {
    // cache is best-effort
  }

  const est = estimateTokens(opts.system.length + opts.user.length, opts.maxOut);
  const l = limits();
  let waited = 0;

  for (const model of order) {
    if (!(await checkBudget(model, est))) {
      if (process.env.LLM_DEBUG === "1")
        console.warn(`[llm] ${opts.role} ${model}: skipped by budget guard`);
      continue;
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await chat({ model, system: opts.system, user: opts.user, maxOut: opts.maxOut });
        await recordUsage(
          model,
          { tokensIn: r.tokensIn, tokensOut: r.tokensOut, tokensReserved: est },
          "live",
        );
        const parsed = opts.schema.safeParse(safeParse(r.content));
        if (!parsed.success) return null; // invalid output: rules mode, no extra tokens spent
        try {
          await putCached(cacheKey, parsed.data);
        } catch {
          // ignore
        }
        return {
          data: parsed.data,
          model,
          tokensIn: r.tokensIn,
          tokensOut: r.tokensOut,
          cached: false,
        };
      } catch (e) {
        if (!(e instanceof LlmHttpError)) return null;
        if (process.env.LLM_DEBUG === "1")
          console.warn(
            `[llm] ${opts.role} ${model} attempt ${attempt}: HTTP ${e.status}, retry-after ${e.retryAfterMs ?? "none"} ms`,
          );
        const retriable = e.status === 429 || e.status >= 500;
        if (!retriable) return null; // bad key or request: rules mode
        if (
          e.status === 429 &&
          attempt === 0 &&
          e.retryAfterMs !== null &&
          e.retryAfterMs <= l.maxWaitMs &&
          waited + e.retryAfterMs <= l.maxTesterWaitMs
        ) {
          waited += e.retryAfterMs;
          await sleep(e.retryAfterMs);
          continue;
        }
        break; // next model
      }
    }
  }
  return null;
}

function safeParse(content: string): unknown {
  try {
    return parseJsonLoose(content);
  } catch {
    return null;
  }
}
