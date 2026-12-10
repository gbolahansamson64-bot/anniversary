
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin } from "@/lib/admin-auth";
import { requirePrivate } from "@/lib/private-auth";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COLUMNS = "id, body, publish_at, viewed_at";

const unavailable = () =>
  NextResponse.json(
    { message: "The database is not configured yet." },
    { status: 503 }
  );

const failed = () =>
  NextResponse.json(
    { message: "Something went wrong. Please try again." },
    { status: 500 }
  );

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function validId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value.trim()
    )
  );
}

/** Return only surprises that are ready for her to see. */
export async function GET(request: NextRequest) {
  const denied = requirePrivate(request);
  if (denied) return denied;

  if (!isSupabaseConfigured()) return unavailable();

  try {
    const now = new Date().toISOString();

    const { data, error } = await supabaseAdmin()
      .from("surprises")
      .select(COLUMNS)
      .eq("status", "scheduled")
      .lte("publish_at", now)
      .order("publish_at", { ascending: false });

    if (error) {
      console.error("[private surprises] load failed:", error.message);
      return failed();
    }

    return noStore(
      NextResponse.json({ surprises: data ?? [] })
    );
  } catch (error) {
    console.error("[private surprises] unexpected load error:", error);
    return failed();
  }
}

/** Record the first time she opens an available surprise. */
export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return noStore(
      NextResponse.json(
        { message: "Request blocked." },
        { status: 403 }
      )
    );
  }

  const denied = requirePrivate(request);
  if (denied) return denied;

  if (!isSupabaseConfigured()) return unavailable();

  let payload: Record<string, unknown>;

  try {
    const parsed: unknown = await request.json();

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid payload");
    }

    payload = parsed as Record<string, unknown>;
  } catch {
    return noStore(
      NextResponse.json(
        { message: "Invalid request." },
        { status: 400 }
      )
    );
  }

  if (
    Object.keys(payload).length !== 1 ||
    !validId(payload.id)
  ) {
    return noStore(
      NextResponse.json(
        { message: "A valid surprise ID is required." },
        { status: 400 }
      )
    );
  }

  try {
    const db = supabaseAdmin();
    const now = new Date().toISOString();

    // This query only finds surprises that are currently available to her.
    const { data: surprise, error: lookupError } = await db
      .from("surprises")
      .select("id, viewed_at")
      .eq("id", payload.id.trim())
      .eq("status", "scheduled")
      .lte("publish_at", now)
      .maybeSingle();

    if (lookupError) {
      console.error("[private surprises] lookup failed:", lookupError.message);
      return failed();
    }

    // Do not reveal whether an unavailable ID exists.
    if (!surprise) {
      return noStore(
        NextResponse.json(
          { message: "Surprise not found." },
          { status: 404 }
        )
      );
    }

    // Only the request that successfully records the first opening
    // creates a notification. This also prevents duplicate notifications.
    if (!surprise.viewed_at) {
      const { data: updatedSurprise, error: updateError } = await db
        .from("surprises")
        .update({ viewed_at: now })
        .eq("id", surprise.id)
        .is("viewed_at", null)
        .select("id")
        .maybeSingle();

      if (updateError) {
        console.error(
          "[private surprises] view tracking failed:",
          updateError.message
        );
        return failed();
      }

      if (updatedSurprise) {
        const { error: notificationError } = await db
          .from("notifications")
          .insert({
            type: "surprise_viewed",
            title: "Tunmise ❤️ opened a Daily Surprise",
            ref_table: "surprises",
            ref_id: surprise.id,
          });

        // Notification failure should not undo a successfully recorded view.
        if (notificationError) {
          console.error(
            "[private surprises] notification creation failed:",
            notificationError.message
          );
        }
      }
    }

    return noStore(NextResponse.json({ ok: true }));
  } catch (error) {
    console.error("[private surprises] unexpected update error:", error);
    return failed();
  }
}
