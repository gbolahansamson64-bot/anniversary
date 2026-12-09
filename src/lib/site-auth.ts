import "server-only";
import { type NextRequest, NextResponse } from "next/server";
import { isValidSession, sessionCookieName } from "@/lib/session";

/** The whole girlfriend-facing OUR SPACE app is protected by the original relationship PIN. */
export function requireSiteSession(request: NextRequest) {
  let allowed = false;
  try { allowed = isValidSession(request.cookies.get(sessionCookieName())?.value); } catch { allowed = false; }
  return allowed ? null : NextResponse.json({ message: "Unlock Our Space first." }, { status: 401 });
}
