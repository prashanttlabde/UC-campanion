import { cookies } from "next/headers";
import { ADMIN_COOKIE, adminCookieValue, tokenMatches } from "@/lib/admin";
import { clientIp, rateLimit } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Accepts the admin token once (query, x-admin-token header, or form), then stores a hashed cookie. */
async function enter(request: Request, formToken: string | null) {
  const url = new URL(request.url);
  const rl = await rateLimit({
    ip: clientIp(request.headers),
    route: "admin",
    limit: 10,
    windowSeconds: 600,
  });
  if (!rl.ok) return new Response("Too many tries.", { status: 429 });
  const token = request.headers.get("x-admin-token") ?? url.searchParams.get("token") ?? formToken;
  if (!tokenMatches(token)) return Response.redirect(new URL("/admin?error=1", url), 303);
  (await cookies()).set(ADMIN_COOKIE, adminCookieValue()!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/admin",
    maxAge: 60 * 60 * 24 * 30,
  });
  return Response.redirect(new URL("/admin", url), 303);
}

export async function GET(request: Request) {
  return enter(request, null);
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const t = form?.get("token");
  return enter(request, typeof t === "string" ? t : null);
}
