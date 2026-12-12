import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";

/** Bump when a prompt changes. Stored on every case. */
export const PROMPT_VERSION = "v2";

const cache = new Map<string, string>();

export function prompt(name: "planner" | "writer" | "extract"): string {
  let s = cache.get(name);
  if (!s) {
    s = readFileSync(path.join(process.cwd(), "lib/ai/prompts", `${name}.md`), "utf8").trim();
    cache.set(name, s);
  }
  return s;
}
