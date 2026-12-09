import "server-only";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { adminCookieName, isValidAdminToken } from "@/lib/admin-session";

/** For server components and layouts. */
export async function isAdminAuthenticated() {
  try {
    const jar = await cookies();
    return isValidAdminToken(jar.get(adminCookieName())?.value);
  } catch {
    return false;
  }
}

/**
 * For every /api/admin/* route handler (except login). Returns a 401 response to send back,
 * or null when the caller is a signed-in admin:
 *   const denied = requireAdmin(request); if (denied) return denied;
 */
export function requireAdmin(request: NextRequest) {
  if (isValidAdminToken(request.cookies.get(adminCookieName())?.value)) return null;
  return NextResponse.json({ message: "Not authorised." }, { status: 401 });
}

/** Rejects cross-site POSTs. Use on every state-changing admin route. */
export function hasSameOrigin(request: NextRequest) {
  const host = request.headers.get("host") ?? request.nextUrl.host;
  const origin = request.headers.get("origin");
  if (origin) {
    try { return new URL(origin).host === host; } catch { return false; }
  }
  const site = request.headers.get("sec-fetch-site");
  return site === "same-origin" || site === "none";
}
