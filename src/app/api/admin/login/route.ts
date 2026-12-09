import { createHash, timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin } from "@/lib/admin-auth";
import { adminCookieName, adminSessionMaxAge, createAdminToken } from "@/lib/admin-session";
import { isRateLimited } from "@/lib/rate-limit";

export const runtime = "nodejs";
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const digest = (value: string) => createHash("sha256").update(value).digest();
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ message: "Request blocked." }, { status: 403 });

  const password = process.env.ADMIN_PASSWORD;
  let token: string;
  try {
    if (!password || password.length < 12) throw new Error("ADMIN_PASSWORD is missing or too short.");
    token = createAdminToken(); // also validates ADMIN_SESSION_SECRET
  } catch {
    return NextResponse.json({ message: "Admin sign-in is not configured yet." }, { status: 503 });
  }

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = forwarded || request.headers.get("x-real-ip") || "unknown";
  try {
    if (await isRateLimited(`our-space:admin-login:${clientIp}`, WINDOW_MS, MAX_ATTEMPTS)) {
      return NextResponse.json({ message: "Too many attempts. Please try again in 15 minutes." }, { status: 429 });
    }
  } catch {
    return NextResponse.json({ message: "Please try again in a moment." }, { status: 503 });
  }

  let body: { password?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Enter your password." }, { status: 400 }); }
  const given = typeof body.password === "string" && body.password.length <= 200 ? body.password : "";
  const matches = given.length > 0 && timingSafeEqual(digest(given), digest(password));
  if (!matches) {
    await wait(600);
    return NextResponse.json({ message: "That password is not right." }, { status: 401 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(adminCookieName(), token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: adminSessionMaxAge(),
  });
  return response;
}
