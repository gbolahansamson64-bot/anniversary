
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin, requireAdmin } from "@/lib/admin-auth";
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

/** Load all bucket-list activities for the admin. */
export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return noStore(denied);

  if (!isSupabaseConfigured()) return unavailable();

  try {
    const { data, error } = await supabaseAdmin()
      .from("bucket_items")
      .select(
        "id, title, note, completed, completed_at, completed_by, created_at, updated_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[admin bucket list] load failed:", error.message);
      return failed();
    }

    return noStore(NextResponse.json({ items: data ?? [] }));
  } catch (error) {
    console.error("[admin bucket list] unexpected load error:", error);
    return failed();
  }
}

/** Create a new bucket-list activity. */
export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return noStore(
      NextResponse.json({ message: "Request blocked." }, { status: 403 })
    );
  }

  const denied = requireAdmin(request);
  if (denied) return noStore(denied);

  if (!isSupabaseConfigured()) return unavailable();

  const payload = await readPayload(request);

  if (!payload) {
    return noStore(
      NextResponse.json({ message: "Invalid request." }, { status: 400 })
    );
  }

  const title = typeof payload.title === "string" ? payload.title.trim() : "";
  const note =
    typeof payload.note === "string" ? payload.note.trim() : "";

  if (!title || title.length > 200) {
    return noStore(
      NextResponse.json(
        { message: "Titles must be 1 to 200 characters." },
        { status: 400 }
      )
    );
  }

  if (note.length > 1000) {
    return noStore(
      NextResponse.json(
        { message: "Notes cannot exceed 1000 characters." },
        { status: 400 }
      )
    );
  }

  try {
    const { data, error } = await supabaseAdmin()
      .from("bucket_items")
      .insert({
        title,
        note: note || null,
        completed: false,
        completed_at: null,
        completed_by: null,
      })
      .select(
        "id, title, note, completed, completed_at, completed_by, created_at, updated_at"
      )
      .single();

    if (error || !data) {
      console.error("[admin bucket list] create failed:", error?.message);
      return failed();
    }

    return noStore(
      NextResponse.json({ item: data }, { status: 201 })
    );
  } catch (error) {
    console.error("[admin bucket list] unexpected create error:", error);
    return failed();
  }
}

/** Edit an activity or change its completion status. */
export async function PATCH(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return noStore(
      NextResponse.json({ message: "Request blocked." }, { status: 403 })
    );
  }

  const denied = requireAdmin(request);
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

  try {
    const db = supabaseAdmin();
    const id = payload.id.trim();

    const { data: existing, error: lookupError } = await db
      .from("bucket_items")
      .select(
        "id, title, note, completed, completed_at, completed_by, created_at, updated_at"
      )
      .eq("id", id)
      .maybeSingle();

    if (lookupError) {
      console.error("[admin bucket list] lookup failed:", lookupError.message);
      return failed();
    }

    if (!existing) {
      return noStore(
        NextResponse.json(
          { message: "Activity not found." },
          { status: 404 }
        )
      );
    }

    const updates: Record<string, unknown> = {};

    if (Object.prototype.hasOwnProperty.call(payload, "title")) {
      if (typeof payload.title !== "string") {
        return noStore(
          NextResponse.json(
            { message: "Invalid activity title." },
            { status: 400 }
          )
        );
      }

      const title = payload.title.trim();

      if (!title || title.length > 200) {
        return noStore(
          NextResponse.json(
            { message: "Titles must be 1 to 200 characters." },
            { status: 400 }
          )
        );
      }

      updates.title = title;
    }

    if (Object.prototype.hasOwnProperty.call(payload, "note")) {
      if (payload.note !== null && typeof payload.note !== "string") {
        return noStore(
          NextResponse.json(
            { message: "Invalid activity note." },
            { status: 400 }
          )
        );
      }

      const note =
        typeof payload.note === "string" ? payload.note.trim() : "";

      if (note.length > 1000) {
        return noStore(
          NextResponse.json(
            { message: "Notes cannot exceed 1000 characters." },
            { status: 400 }
          )
        );
      }

      updates.note = note || null;
    }

    if (Object.prototype.hasOwnProperty.call(payload, "completed")) {
      if (typeof payload.completed !== "boolean") {
        return noStore(
          NextResponse.json(
            { message: "Invalid completion status." },
            { status: 400 }
          )
        );
      }

      updates.completed = payload.completed;

      if (payload.completed) {
        if (!existing.completed) {
          updates.completed_at = new Date().toISOString();
          updates.completed_by = "admin";
        }
      } else {
        updates.completed_at = null;
        updates.completed_by = null;
      }
    }

    if (Object.keys(updates).length === 0) {
      return noStore(
        NextResponse.json(
          { message: "There are no changes to save." },
          { status: 400 }
        )
      );
    }

    const { data, error } = await db
      .from("bucket_items")
      .update(updates)
      .eq("id", id)
      .select(
        "id, title, note, completed, completed_at, completed_by, created_at, updated_at"
      )
      .single();

    if (error || !data) {
      console.error("[admin bucket list] update failed:", error?.message);
      return failed();
    }

    return noStore(NextResponse.json({ item: data }));
  } catch (error) {
    console.error("[admin bucket list] unexpected update error:", error);
    return failed();
  }
}

/** Delete a bucket-list activity. */
export async function DELETE(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return noStore(
      NextResponse.json({ message: "Request blocked." }, { status: 403 })
    );
  }

  const denied = requireAdmin(request);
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

  try {
    const { error } = await supabaseAdmin()
      .from("bucket_items")
      .delete()
      .eq("id", payload.id.trim());

    if (error) {
      console.error("[admin bucket list] delete failed:", error.message);
      return failed();
    }

    return noStore(NextResponse.json({ success: true }));
  } catch (error) {
    console.error("[admin bucket list] unexpected delete error:", error);
    return failed();
  }
}
