
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin, requireAdmin } from "@/lib/admin-auth";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { message: "Request blocked." },
      { status: 403 }
    );
  }

  const denied = requireAdmin(request);
  if (denied) return denied;

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { message: "The database is not configured yet." },
      { status: 503 }
    );
  }

  const clearedAt = new Date().toISOString();

  const { error } = await supabaseAdmin()
    .from("chat_visibility")
    .upsert(
      {
        viewer: "her",
        cleared_at: clearedAt,
      },
      { onConflict: "viewer" }
    );

  if (error) {
    console.error("[admin messages] clear failed:", error.message);

    return NextResponse.json(
      { message: "Could not clear her chat. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ clearedAt });
}
