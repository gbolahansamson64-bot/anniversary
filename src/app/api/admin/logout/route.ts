import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin } from "@/lib/admin-auth";
import { adminCookieName } from "@/lib/admin-session";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ message: "Request blocked." }, { status: 403 });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(adminCookieName(), "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
