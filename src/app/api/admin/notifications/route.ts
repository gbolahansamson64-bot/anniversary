
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin, requireAdmin } from "@/lib/admin-auth";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const COLUMNS =
  "id, type, title, ref_table, ref_id, read_at, created_at";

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

/** Load the latest notifications for the authenticated admin. */
export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return noStore(denied);

  if (!isSupabaseConfigured()) return unavailable();

  try {
    const { data, error } = await supabaseAdmin()
      .from("notifications")
      .select(COLUMNS)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("[admin notifications] load failed:", error.message);
      return failed();
    }

    return noStore(
      NextResponse.json({ notifications: data ?? [] })
    );
  } catch (error) {
    console.error("[admin notifications] unexpected load error:", error);
    return failed();
  }
}

/** Mark one notification or all unread notifications as read. */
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

  if (!payload) {
    return noStore(
      NextResponse.json({ message: "Invalid request." }, { status: 400 })
    );
  }

  const markAll = payload.all === true;

  if (
    (markAll && Object.prototype.hasOwnProperty.call(payload, "id")) ||
    (!markAll && !validId(payload.id))
  ) {
    return noStore(
      NextResponse.json(
        { message: "Provide a valid notification ID or set all to true." },
        { status: 400 }
      )
    );
  }

  try {
    const db = supabaseAdmin();
    const readAt = new Date().toISOString();

    const result = markAll
      ? await db
          .from("notifications")
          .update({ read_at: readAt })
          .is("read_at", null)
          .select(COLUMNS)
      : await db
          .from("notifications")
          .update({ read_at: readAt })
          .eq("id", (payload.id as string).trim())
          .is("read_at", null)
          .select(COLUMNS);

    if (result.error) {
      console.error(
        "[admin notifications] mark as read failed:",
        result.error.message
      );
      return failed();
    }

    return noStore(
      NextResponse.json({
        updated: result.data?.length ?? 0,
        notifications: result.data ?? [],
      })
    );
  } catch (error) {
    console.error(
      "[admin notifications] unexpected update error:",
      error
    );
    return failed();
  }
}
