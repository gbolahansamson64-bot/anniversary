
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin } from "@/lib/admin-auth";
import { requirePrivate } from "@/lib/private-auth";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

function isAvailable(
  letter: { status: string; publish_at: string | null },
  now: number
) {
  if (letter.status === "published") return true;

  return (
    letter.status === "scheduled" &&
    Boolean(letter.publish_at) &&
    Date.parse(letter.publish_at as string) <= now
  );
}

/** Save or update her current heart state for an available Love Letter. */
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
  if (denied) return noStore(denied);

  if (!isSupabaseConfigured()) return noStore(unavailable());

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
    Object.keys(payload).length !== 2 ||
    !validId(payload.id) ||
    typeof payload.is_hearted !== "boolean"
  ) {
    return noStore(
      NextResponse.json(
        { message: "A valid letter ID and heart state are required." },
        { status: 400 }
      )
    );
  }

  try {
    const db = supabaseAdmin();
    const now = Date.now();

    const { data: letter, error: lookupError } = await db
      .from("letters")
      .select("id, status, publish_at")
      .eq("id", payload.id.trim())
      .maybeSingle();

    if (lookupError) {
      console.error(
        "[letter reaction] letter lookup failed:",
        lookupError.message
      );
      return noStore(failed());
    }

    if (!letter || !isAvailable(letter, now)) {
      return noStore(
        NextResponse.json(
          { message: "Letter not found." },
          { status: 404 }
        )
      );
    }

    const { error: saveError } = await db
      .from("letter_reactions")
      .upsert(
        {
          letter_id: letter.id,
          is_hearted: payload.is_hearted,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "letter_id" }
      );

    if (saveError) {
      console.error(
        "[letter reaction] save failed:",
        saveError.message
      );
      return noStore(failed());
    }

    return noStore(
      NextResponse.json({
        ok: true,
        id: letter.id,
        is_hearted: payload.is_hearted,
      })
    );
  } catch (error) {
    console.error(
      "[letter reaction] unexpected error:",
      error
    );
    return noStore(failed());
  }
}
