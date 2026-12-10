
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin } from "@/lib/admin-auth";
import { requirePrivate } from "@/lib/private-auth";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function unavailable() {
  return noStore(
    NextResponse.json(
      { message: "The database is not configured yet." },
      { status: 503 }
    )
  );
}

function failed() {
  return noStore(
    NextResponse.json(
      { message: "Something went wrong. Please try again." },
      { status: 500 }
    )
  );
}

function validId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value.trim()
    )
  );
}

async function readPayload(request: NextRequest) {
  try {
    const parsed: unknown = await request.json();

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }

    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Load all bucket-list activities for the private relationship space. */
export async function GET(request: NextRequest) {
  const denied = requirePrivate(request);
  if (denied) return noStore(denied);

  if (!isSupabaseConfigured()) return unavailable();

  try {
    const { data, error } = await supabaseAdmin()
      .from("bucket_items")
      .select(
        "id, title, note, completed, completed_at, completed_by, created_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[private bucket list] load failed:", error.message);
      return failed();
    }

    return noStore(NextResponse.json({ items: data ?? [] }));
  } catch (error) {
    console.error("[private bucket list] unexpected load error:", error);
    return failed();
  }
}

/** Let her mark an activity as completed or undo its completion. */
export async function PATCH(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return noStore(
      NextResponse.json({ message: "Request blocked." }, { status: 403 })
    );
  }

  const denied = requirePrivate(request);
  if (denied) return noStore(denied);

  if (!isSupabaseConfigured()) return unavailable();

  const payload = await readPayload(request);

  if (!payload || !validId(payload.id)) {
    return noStore(
      NextResponse.json(
        { message: "A valid activity ID is required." },
        { status: 400 }
      )
    );
  }

  if (typeof payload.completed !== "boolean") {
    return noStore(
      NextResponse.json(
        { message: "A valid completion status is required." },
        { status: 400 }
      )
    );
  }

  try {
    const db = supabaseAdmin();
    const id = payload.id.trim();
    const completed = payload.completed;

    const { data: existing, error: lookupError } = await db
      .from("bucket_items")
      .select("id, completed")
      .eq("id", id)
      .maybeSingle();

    if (lookupError) {
      console.error("[private bucket list] lookup failed:", lookupError.message);
      return failed();
    }

    if (!existing) {
      return noStore(
        NextResponse.json(
          { message: "This bucket-list activity could not be found." },
          { status: 404 }
        )
      );
    }

    const updates = {
      completed,
      completed_at: completed ? new Date().toISOString() : null,
      completed_by: completed ? "her" : null,
    };

    const { data: item, error: updateError } = await db
      .from("bucket_items")
      .update(updates)
      .eq("id", id)
      .select(
        "id, title, note, completed, completed_at, completed_by, created_at"
      )
      .single();

    if (updateError || !item) {
      console.error(
        "[private bucket list] update failed:",
        updateError?.message
      );
      return failed();
    }

    // Notify the admin only when she completes an activity for the first time.
    if (completed && !existing.completed) {
      const notification = await db.from("notifications").insert({
        type: "bucket_completed",
        title: "Tunmise ❤️ completed a bucket-list activity",
        ref_table: "bucket_items",
        ref_id: id,
      });

      if (notification.error) {
        console.error(
          "[private bucket list] notification failed:",
          notification.error.message
        );
      }
    }

    return noStore(NextResponse.json({ item }));
  } catch (error) {
    console.error("[private bucket list] unexpected update error:", error);
    return failed();
  }
}
