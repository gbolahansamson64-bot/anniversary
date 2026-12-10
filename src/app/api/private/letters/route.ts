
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

/** Return available letters together with their saved heart status. */
export async function GET(request: NextRequest) {
  const denied = requirePrivate(request);
  if (denied) return noStore(denied);

  if (!isSupabaseConfigured()) return noStore(unavailable());

  try {
    const db = supabaseAdmin();
    const now = Date.now();

    const { data, error } = await db
      .from("letters")
      .select("id, title, body, publish_at, opened_at, status")
      .in("status", ["published", "scheduled"])
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[private letters] load failed:", error.message);
      return noStore(failed());
    }

    const availableLetters = (data ?? []).filter((letter) =>
      isAvailable(letter, now)
    );

    const letterIds = availableLetters.map((letter) => letter.id);

    let reactions: { letter_id: string; is_hearted: boolean }[] = [];

    if (letterIds.length > 0) {
      const { data: reactionData, error: reactionError } = await db
        .from("letter_reactions")
        .select("letter_id, is_hearted")
        .in("letter_id", letterIds);

      if (reactionError) {
        console.error(
          "[private letters] reaction load failed:",
          reactionError.message
        );
        return noStore(failed());
      }

      reactions = reactionData ?? [];
    }

    const reactionByLetter = new Map(
      reactions.map((reaction) => [
        reaction.letter_id,
        reaction.is_hearted,
      ])
    );

    const letters = availableLetters.map(
      ({ id, title, body, publish_at, opened_at }) => ({
        id,
        title,
        body,
        publish_at,
        opened_at,
        is_hearted: reactionByLetter.get(id) ?? false,
      })
    );

    return noStore(NextResponse.json({ letters }));
  } catch (error) {
    console.error("[private letters] unexpected load error:", error);
    return noStore(failed());
  }
}

/** Record the first time she opens an available letter. */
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

  if (Object.keys(payload).length !== 1 || !validId(payload.id)) {
    return noStore(
      NextResponse.json(
        { message: "A valid letter ID is required." },
        { status: 400 }
      )
    );
  }

  try {
    const db = supabaseAdmin();
    const now = Date.now();

    const { data: letter, error: lookupError } = await db
      .from("letters")
      .select("id, status, publish_at, opened_at")
      .eq("id", payload.id.trim())
      .maybeSingle();

    if (lookupError) {
      console.error("[private letters] lookup failed:", lookupError.message);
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

    // Only the request that successfully records the first opening
    // creates a notification. This also prevents duplicate notifications.
    if (!letter.opened_at) {
      const { data: updatedLetter, error: updateError } = await db
        .from("letters")
        .update({ opened_at: new Date().toISOString() })
        .eq("id", letter.id)
        .is("opened_at", null)
        .select("id")
        .maybeSingle();

      if (updateError) {
        console.error(
          "[private letters] opening tracking failed:",
          updateError.message
        );
        return noStore(failed());
      }

      if (updatedLetter) {
        const { error: notificationError } = await db
          .from("notifications")
          .insert({
            type: "letter_opened",
            title: "Tunmise ❤️ opened a Love Letter",
            ref_table: "letters",
            ref_id: letter.id,
          });

        // Notification failure should not undo a successfully recorded opening.
        if (notificationError) {
          console.error(
            "[private letters] notification creation failed:",
            notificationError.message
          );
        }
      }
    }

    return noStore(NextResponse.json({ ok: true }));
  } catch (error) {
    console.error("[private letters] unexpected update error:", error);
    return noStore(failed());
  }
}
