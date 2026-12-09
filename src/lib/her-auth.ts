import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import { isValidSession, sessionCookieName } from "@/lib/session";

/**
 * For every route she uses (her PIN session). Returns a 401 response to send back,
 * or null when the caller has unlocked Our Space:
 *   const denied = requireHer(request); if (denied) return denied;
 * Her session can never open an /api/admin/* route: those use a different cookie and secret.
 */
export function requireHer(request: NextRequest) {
  let allowed = false;
  try { allowed = isValidSession(request.cookies.get(sessionCookieName())?.value); } catch { allowed = false; }
  if (allowed) return null;
  return NextResponse.json({ message: "Please unlock our space first." }, { status: 401 });
}