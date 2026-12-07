import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, sessionCookieName, sessionMaxAge } from "@/lib/session";

export const runtime = "nodejs";
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const attempts = new Map<string, { count: number; resetAt: number }>();

async function hitLimit(key: string) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    const response = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([["INCR", key], ["EXPIRE", key, String(Math.ceil(WINDOW_MS / 1000) + 60)]]),
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Rate-limit store unavailable");
    const results = await response.json() as Array<{ result: number }>;
    return Number(results[0]?.result ?? MAX_ATTEMPTS + 1) > MAX_ATTEMPTS;
  }
  const now = Date.now();
  for (const [storedKey, entry] of attempts) if (entry.resetAt <= now) attempts.delete(storedKey);
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}

export async function POST(request: NextRequest) {
  const pin = process.env.ACCESS_PIN;
  const sessionSecret = process.env.SESSION_SECRET;
  if (!pin || !/^\d{4}$/.test(pin) || !sessionSecret || sessionSecret.length < 32) {
    return NextResponse.json({ message: "This private space is not configured yet." }, { status: 503 });
  }
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = forwarded || request.headers.get("x-real-ip") || "unknown";
  try {
    if (await hitLimit(`our-space:unlock:${clientIp}`)) {
      return NextResponse.json({ message: "A little pause, please. Try again in 15 minutes 💗" }, { status: 429 });
    }
  } catch {
    return NextResponse.json({ message: "Please try again in a moment." }, { status: 503 });
  }
  let body: { pin?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Enter four digits to continue." }, { status: 400 }); }
  if (typeof body.pin !== "string" || !/^\d{4}$/.test(body.pin) || body.pin !== pin) {
    return NextResponse.json({ message: "Oops! That's not our special date 💗" }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookieName(), createSessionToken(), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: sessionMaxAge(),
  });
  return response;
}
