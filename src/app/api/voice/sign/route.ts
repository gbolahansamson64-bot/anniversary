import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin } from "@/lib/admin-auth";
import { requirePrivate } from "@/lib/private-auth";
import { isRateLimited } from "@/lib/rate-limit";
import { signVoiceUpload } from "@/lib/voice";

/** HER side: gives her browser a short-lived signature to upload one voice note to Cloudinary. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ message: "Request blocked." }, { status: 403 });
  const denied = requirePrivate(request);
  if (denied) return denied;

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = forwarded || request.headers.get("x-real-ip") || "unknown";
  try {
    if (await isRateLimited(`our-space:voice:${clientIp}`, 60_000, 12)) {
      return NextResponse.json({ message: "Slow down a little, my love. Try again in a minute 💗" }, { status: 429 });
    }
  } catch {
    return NextResponse.json({ message: "Please try again in a moment." }, { status: 503 });
  }

  const signed = signVoiceUpload();
  if (!signed) return NextResponse.json({ message: "Voice notes are resting for a moment. Please try again soon 💗" }, { status: 503 });
  return NextResponse.json(signed);
}
