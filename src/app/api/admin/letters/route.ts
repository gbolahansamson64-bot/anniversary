
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin, requireAdmin } from "@/lib/admin-auth";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type LetterStatus = "draft" | "scheduled" | "published";

const COLUMNS =
  "id, title, body, status, publish_at, opened_at, created_at, updated_at";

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

function validStatus(value: unknown): value is LetterStatus {
  return (
    value === "draft" ||
    value === "scheduled" ||
    value === "published"
  );
}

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

/** Load letters and their reaction states for the admin dashboard. */
export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  if (!isSupabaseConfigured()) return unavailable();

  try {
    const db = supabaseAdmin();

    const { data, error } = await db
      .from("letters")
      .select(COLUMNS)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[admin letters] load failed:", error.message);
      return noStore(failed());
    }

    const letters = data ?? [];

    if (letters.length === 0) {
      return noStore(NextResponse.json({ letters: [] }));
    }

    const letterIds = letters.map((letter) => letter.id);

    const { data: reactions, error: reactionsError } = await db
      .from("letter_reactions")
      .select("letter_id, is_hearted")
      .in("letter_id", letterIds);

    if (reactionsError) {
      console.error(
        "[admin letters] reaction lookup failed:",
        reactionsError.message
      );
      return noStore(failed());
    }

    const reactionMap = new Map(
      (reactions ?? []).map((reaction) => [
        reaction.letter_id,
        reaction.is_hearted,
      ])
    );

    const result = letters.map((letter) => ({
      ...letter,
      has_reacted: reactionMap.has(letter.id),
      is_hearted: reactionMap.get(letter.id) ?? false,
    }));

    return noStore(NextResponse.json({ letters: result }));
  } catch (error) {
    console.error("[admin letters] unexpected load error:", error);
    return noStore(failed());
  }
}

/** Create a letter. */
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

  const title = typeof payload.title === "string" ? payload.title.trim() : "";
  const body = typeof payload.body === "string" ? payload.body.trim() : "";
  const status = payload.status ?? "draft";

  if (!title || title.length > 200) {
    return NextResponse.json(
      { message: "Letter titles must be 1 to 200 characters." },
      { status: 400 }
    );
  }

  if (!body || body.length > 20000) {
    return NextResponse.json(
      { message: "Letters must be 1 to 20000 characters." },
      { status: 400 }
    );
  }

  if (!validStatus(status)) {
    return NextResponse.json(
      { message: "Invalid letter status." },
      { status: 400 }
    );
  }

  let publishAt: string | null = null;

  if (status === "scheduled") {
    if (!validDate(payload.publish_at)) {
      return NextResponse.json(
        { message: "Choose a valid date and time for this letter." },
        { status: 400 }
      );
    }

    publishAt = new Date(payload.publish_at).toISOString();

    if (Date.parse(publishAt) <= Date.now()) {
      return NextResponse.json(
        { message: "The scheduled time must be in the future." },
        { status: 400 }
      );
    }
  } else if (status === "published") {
    publishAt = validDate(payload.publish_at)
      ? new Date(payload.publish_at).toISOString()
      : new Date().toISOString();
  }

  try {
    const { data, error } = await supabaseAdmin()
      .from("letters")
      .insert({
        title,
        body,
        status,
        publish_at: publishAt,
      })
      .select(COLUMNS)
      .single();

    if (error || !data) {
      console.error("[admin letters] create failed:", error?.message);
      return failed();
    }

    return noStore(
      NextResponse.json({ letter: data }, { status: 201 })
    );
  } catch (error) {
    console.error("[admin letters] unexpected create error:", error);
    return failed();
  }
}

/** Edit a letter or change its publication status. */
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

  if (!validId(payload.id)) {
    return NextResponse.json(
      { message: "A valid letter ID is required." },
      { status: 400 }
    );
  }

  const id = payload.id.trim();

  try {
    const db = supabaseAdmin();

    const { data: existing, error: lookupError } = await db
      .from("letters")
      .select(COLUMNS)
      .eq("id", id)
      .maybeSingle();

    if (lookupError) {
      console.error("[admin letters] lookup failed:", lookupError.message);
      return failed();
    }

    if (!existing) {
      return NextResponse.json(
        { message: "Letter not found." },
        { status: 404 }
      );
    }

    const updates: Record<string, unknown> = {};

    if (Object.prototype.hasOwnProperty.call(payload, "title")) {
      if (typeof payload.title !== "string") {
        return NextResponse.json(
          { message: "Invalid letter title." },
          { status: 400 }
        );
      }

      const title = payload.title.trim();

      if (!title || title.length > 200) {
        return NextResponse.json(
          { message: "Letter titles must be 1 to 200 characters." },
          { status: 400 }
        );
      }

      updates.title = title;
    }

    if (Object.prototype.hasOwnProperty.call(payload, "body")) {
      if (typeof payload.body !== "string") {
        return NextResponse.json(
          { message: "Invalid letter body." },
          { status: 400 }
        );
      }

      const body = payload.body.trim();

      if (!body || body.length > 20000) {
        return NextResponse.json(
          { message: "Letters must be 1 to 20000 characters." },
          { status: 400 }
        );
      }

      updates.body = body;
    }

    const nextStatus = payload.status ?? existing.status;

    if (!validStatus(nextStatus)) {
      return NextResponse.json(
        { message: "Invalid letter status." },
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
          { message: "Invalid publication date." },
          { status: 400 }
        );
      }

      updates.publish_at = nextPublishAt;
    }

    if (
      nextStatus === "published" &&
      existing.status !== "published" &&
      !Object.prototype.hasOwnProperty.call(payload, "publish_at")
    ) {
      nextPublishAt = new Date().toISOString();
      updates.publish_at = nextPublishAt;
    }

    if (nextStatus === "scheduled") {
      if (!nextPublishAt) {
        return NextResponse.json(
          { message: "A scheduled letter needs a date and time." },
          { status: 400 }
        );
      }

      if (Date.parse(nextPublishAt) <= Date.now()) {
        return NextResponse.json(
          { message: "The scheduled time must be in the future." },
          { status: 400 }
        );
      }
    }

    if (nextStatus === "published" && !nextPublishAt) {
      nextPublishAt = new Date().toISOString();
      updates.publish_at = nextPublishAt;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { message: "There are no changes to save." },
        { status: 400 }
      );
    }

    const { data, error } = await db
      .from("letters")
      .update(updates)
      .eq("id", id)
      .select(COLUMNS)
      .single();

    if (error || !data) {
      console.error("[admin letters] update failed:", error?.message);
      return failed();
    }

    return noStore(NextResponse.json({ letter: data }));
  } catch (error) {
    console.error("[admin letters] unexpected update error:", error);
    return failed();
  }
}
