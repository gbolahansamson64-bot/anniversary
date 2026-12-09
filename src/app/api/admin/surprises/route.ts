
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin, requireAdmin } from "@/lib/admin-auth";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SurpriseStatus = "draft" | "scheduled" | "cancelled";

const COLUMNS =
  "id, body, status, publish_at, viewed_at, created_at, updated_at";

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

function validDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    Number.isFinite(Date.parse(value))
  );
}

function validStatus(value: unknown): value is SurpriseStatus {
  return (
    value === "draft" ||
    value === "scheduled" ||
    value === "cancelled"
  );
}

function noStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/** Load all surprises for the admin dashboard. */
export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  if (!isSupabaseConfigured()) return unavailable();

  try {
    const { data, error } = await supabaseAdmin()
      .from("surprises")
      .select(COLUMNS)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[admin surprises] load failed:", error.message);
      return failed();
    }

    return noStore(NextResponse.json({ surprises: data ?? [] }));
  } catch (error) {
    console.error("[admin surprises] unexpected load error:", error);
    return failed();
  }
}

/** Create a new surprise. */
export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { message: "Request blocked." },
      { status: 403 }
    );
  }

  const denied = requireAdmin(request);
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
    return NextResponse.json(
      { message: "Invalid request." },
      { status: 400 }
    );
  }

  const body = typeof payload.body === "string" ? payload.body.trim() : "";
  const status = payload.status ?? "draft";

  if (!body || body.length > 2000) {
    return NextResponse.json(
      { message: "Surprises must be 1 to 2000 characters." },
      { status: 400 }
    );
  }

  if (!validStatus(status)) {
    return NextResponse.json(
      { message: "Invalid surprise status." },
      { status: 400 }
    );
  }

  let publishAt: string | null = null;

  if (status === "scheduled") {
    if (!validDate(payload.publish_at)) {
      return NextResponse.json(
        { message: "Choose a valid date and time for this surprise." },
        { status: 400 }
      );
    }

    publishAt = new Date(payload.publish_at).toISOString();
  } else if (payload.publish_at != null) {
    if (!validDate(payload.publish_at)) {
      return NextResponse.json(
        { message: "Invalid scheduled date." },
        { status: 400 }
      );
    }
    publishAt = new Date(payload.publish_at).toISOString();
  }

  try {
    const { data, error } = await supabaseAdmin()
      .from("surprises")
      .insert({
        body,
        status,
        publish_at: publishAt,
      })
      .select(COLUMNS)
      .single();

    if (error || !data) {
      console.error("[admin surprises] create failed:", error?.message);
      return failed();
    }

    return noStore(
      NextResponse.json({ surprise: data }, { status: 201 })
    );
  } catch (error) {
    console.error("[admin surprises] unexpected create error:", error);
    return failed();
  }
}

/** Edit a surprise or change its status. */
export async function PATCH(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { message: "Request blocked." },
      { status: 403 }
    );
  }

  const denied = requireAdmin(request);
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
    return NextResponse.json(
      { message: "Invalid request." },
      { status: 400 }
    );
  }

  const id = typeof payload.id === "string" ? payload.id.trim() : "";

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json(
      { message: "A valid surprise ID is required." },
      { status: 400 }
    );
  }

  try {
    const db = supabaseAdmin();

    const { data: existing, error: lookupError } = await db
      .from("surprises")
      .select(COLUMNS)
      .eq("id", id)
      .maybeSingle();

    if (lookupError) {
      console.error("[admin surprises] lookup failed:", lookupError.message);
      return failed();
    }

    if (!existing) {
      return NextResponse.json(
        { message: "Surprise not found." },
        { status: 404 }
      );
    }

    const updates: Record<string, unknown> = {};

    if (Object.prototype.hasOwnProperty.call(payload, "body")) {
      if (typeof payload.body !== "string") {
        return NextResponse.json(
          { message: "Invalid surprise message." },
          { status: 400 }
        );
      }

      const body = payload.body.trim();

      if (!body || body.length > 2000) {
        return NextResponse.json(
          { message: "Surprises must be 1 to 2000 characters." },
          { status: 400 }
        );
      }

      updates.body = body;
    }

    const nextStatus = payload.status ?? existing.status;

    if (!validStatus(nextStatus)) {
      return NextResponse.json(
        { message: "Invalid surprise status." },
        { status: 400 }
      );
    }

    if (Object.prototype.hasOwnProperty.call(payload, "status")) {
      updates.status = nextStatus;
    }

    let nextPublishAt = existing.publish_at as string | null;

    if (Object.prototype.hasOwnProperty.call(payload, "publish_at")) {
      if (payload.publish_at === null || payload.publish_at === "") {
        nextPublishAt = null;
      } else if (validDate(payload.publish_at)) {
        nextPublishAt = new Date(payload.publish_at).toISOString();
      } else {
        return NextResponse.json(
          { message: "Invalid scheduled date." },
          { status: 400 }
        );
      }

      updates.publish_at = nextPublishAt;
    }

    if (nextStatus === "scheduled" && !nextPublishAt) {
      return NextResponse.json(
        { message: "A scheduled surprise needs a date and time." },
        { status: 400 }
      );
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { message: "There are no changes to save." },
        { status: 400 }
      );
    }

    const { data, error } = await db
      .from("surprises")
      .update(updates)
      .eq("id", id)
      .select(COLUMNS)
      .single();

    if (error || !data) {
      console.error("[admin surprises] update failed:", error?.message);
      return failed();
    }

    return noStore(NextResponse.json({ surprise: data }));
  } catch (error) {
    console.error("[admin surprises] unexpected update error:", error);
    return failed();
  }
}
