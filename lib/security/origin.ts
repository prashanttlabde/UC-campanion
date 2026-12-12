/** CSRF defence for mutating route handlers, on top of SameSite=Lax cookies. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin) {
    // Browsers always send Origin on cross-origin POSTs. Non-browser callers are
    // only tolerated outside production (tests, curl).
    return process.env.NODE_ENV !== "production";
  }
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
