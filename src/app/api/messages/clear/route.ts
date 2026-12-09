import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin } from "@/lib/admin-auth";
import { requirePrivate } from "@/lib/private-auth";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

/**
 * HER side: she clears her own chat. Nothing is deleted. We only remember "hide everything up to now"
 * for her; the admin dashboard keeps the whole conversation.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return NextResponse.json({ message: "Request blocked." }, { status: 403 });
  const denied = requirePrivate(request);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return NextResponse.json({ message: "Our chat is resting for a moment. Please try again soon 💗" }, { status: 503 });

  const { data, error } = await supabaseAdmin().rpc("clear_chat_for", { p_viewer: "her" });
  if (error) { console.error("[chat] clear failed:", error.message); return NextResponse.json({ message: "Something went wrong. Please try again." }, { status: 500 }); }
  return NextResponse.json({ clearedAt: data });
}