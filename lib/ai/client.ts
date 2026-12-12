import "server-only";

/**
 * Minimal OpenAI-compatible chat client (Groq base URL). Provider-agnostic:
 * only the base URL, key and model names are configuration.
 */
export class LlmHttpError extends Error {
  constructor(
    public status: number,
    public retryAfterMs: number | null,
    message: string,
  ) {
    super(message);
  }
}

export type ChatResult = {
  content: string;
  tokensIn: number;
  tokensOut: number;
  remainingTokens: number | null;
  finishReason: string | null;
};

type ChatResponse = {
  choices?: Array<{ message?: { content?: string | null }; finish_reason?: string | null }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

const BASE_URL = process.env.LLM_BASE_URL ?? "https://api.groq.com/openai/v1";
const TIMEOUT_MS = 25_000;

export async function chat(opts: {
  model: string;
  system: string;
  user: string;
  maxOut: number;
}): Promise<ChatResult> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new LlmHttpError(401, null, "GROQ_API_KEY is not set");

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      body: JSON.stringify({
        model: opts.model,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
        temperature: 0.2,
        max_completion_tokens: opts.maxOut,
        reasoning_effort: "low",
        response_format: { type: "json_object" },
      }),
    });
  } catch {
    // timeout or network failure: treat like a server error so the ladder moves on
    throw new LlmHttpError(599, null, "request failed or timed out");
  }

  if (!res.ok) {
    const ra = Number(res.headers.get("retry-after"));
    throw new LlmHttpError(
      res.status,
      Number.isFinite(ra) && ra > 0 ? ra * 1000 : null,
      `LLM HTTP ${res.status}`,
    );
  }
  const json = (await res.json()) as ChatResponse;
  const remaining = Number(res.headers.get("x-ratelimit-remaining-tokens"));
  return {
    content: json.choices?.[0]?.message?.content ?? "",
    tokensIn: json.usage?.prompt_tokens ?? 0,
    tokensOut: json.usage?.completion_tokens ?? 0,
    remainingTokens: Number.isFinite(remaining) ? remaining : null,
    finishReason: json.choices?.[0]?.finish_reason ?? null,
  };
}

/** Pulls a JSON object out of a model reply, tolerating code fences. */
export function parseJsonLoose(s: string): unknown {
  const t = s
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf("{");
    const b = t.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error("no JSON in reply");
  }
}
