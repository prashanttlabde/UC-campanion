import "server-only";

export function jsonError(status: number, code: string, message: string, headers?: HeadersInit) {
  return Response.json({ ok: false, error: { code, message } }, { status, headers });
}

export function jsonOk<T>(data: T) {
  return Response.json({ ok: true, data });
}

/** Reads a JSON body with a hard size cap. Returns null if too large or malformed. */
export async function readJsonLimited(request: Request, maxBytes: number): Promise<unknown | null> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) return null;
  const text = await request.text();
  if (text.length > maxBytes) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const RATE_LIMIT_MESSAGE = "You've asked a lot in a short time. Try again in a few minutes.";
