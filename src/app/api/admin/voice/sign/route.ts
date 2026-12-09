import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin, requireAdmin } from "@/lib/admin-auth";
import { signVoiceUpload } from "@/lib/voice";

/** ADMIN side: gives the dashboard a short-lived signature to upload one voice note to Cloudinary. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ message: "Request blocked." }, { status: 403 });
  const denied = requireAdmin(request);
  if (denied) return denied;

  const signed = signVoiceUpload();
  if (!signed) return NextResponse.json({ message: "Cloudinary is not configured on the server (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET)." }, { status: 503 });
  return NextResponse.json(signed);
}
