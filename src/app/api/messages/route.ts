
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin } from "@/lib/admin-auth";
import { requirePrivate } from "@/lib/private-auth";
import { MESSAGE_COLUMNS as COLUMNS, MESSAGE_MAX } from "@/lib/message-types";
import { isRateLimited } from "@/lib/rate-limit";
import { resolveReplyTo } from "@/lib/reply";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";
import { parseVoicePayload } from "@/lib/voice";

/** HER side of the chat. Every handler checks her PIN session on the server first. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const unavailable = () => NextResponse.json({ message: "Our chat is resting for a moment. Please try again soon 💗" }, { status: 503 });
const failed = () => NextResponse.json({ message: "Something went wrong. Please try again." }, { status: 500 });

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/**
 * The conversation, oldest first (the latest 300 messages).
 * Anything she (or you) cleared for her is left out: only messages newer than her "cleared at" moment are returned.
 * The messages themselves are never deleted.
 */
export async function GET(request: NextRequest) {
  const denied = requirePrivate(request);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return unavailable();

  const db = supabaseAdmin();
  const visibility = await db.from("chat_visibility").select("cleared_at").eq("viewer", "her").maybeSingle();

  if (visibility.error) {
    console.error("[chat] visibility failed:", visibility.error.message);
    return failed();
  }

  let query = db.from("messages").select(COLUMNS);

  if (visibility.data?.cleared_at) {
    query = query.gt("created_at", visibility.data.cleared_at);
  }

  const { data, error } = await query.order("created_at", { ascending: false }).limit(300);

  if (error) {
    console.error("[chat] load failed:", error.message);
    return failed();
  }

  const messages = (data ?? []).reverse();
  const letterIds = [...new Set(
    messages
      .map((message) => message.reply_to_letter_id)
      .filter((id): id is string => typeof id === "string" && isUuid(id))
  )];

  let letterTitles = new Map<string, string>();

  if (letterIds.length > 0) {
    const { data: letters, error: lettersError } = await db
      .from("letters")
      .select("id, title")
      .in("id", letterIds);

    if (lettersError) {
      console.error("[chat] Love Letter titles failed:", lettersError.message);
      return failed();
    }

    letterTitles = new Map(
      (letters ?? []).map((letter) => [letter.id, letter.title])
    );
  }

  return NextResponse.json({
    messages: messages.map((message) => ({
      ...message,
      ...(message.reply_to_letter_id
        ? {
            reply_to_letter_title:
              letterTitles.get(message.reply_to_letter_id) ?? "Love Letter",
          }
        : {}),
      ...(message.kind === "voice"
        ? { audio_url: `/api/private/voice/${message.id}` }
        : {}),
    })),
  });
}

/** She sends a message or a voice note. It can optionally reference a Love Letter. */
export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ message: "Request blocked." }, { status: 403 });
  }

  const denied = requirePrivate(request);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return unavailable();

  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const clientIp = forwarded || request.headers.get("x-real-ip") || "unknown";

  try {
    if (await isRateLimited(`our-space:chat:${clientIp}`, 60_000, 20)) {
      return NextResponse.json({ message: "Slow down a little, my love. Try again in a minute 💗" }, { status: 429 });
    }
  } catch {
    return NextResponse.json({ message: "Please try again in a moment." }, { status: 503 });
  }

  let payload: Record<string, unknown>;

  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not-an-object");
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ message: "Write something first." }, { status: 400 });
  }

  let row: Record<string, unknown>;
  let title = "She sent you a message";
  let replyLetterTitle: string | null = null;

  if (payload.kind === "voice") {
    const voice = parseVoicePayload(payload, "her");
    if ("error" in voice) {
      return NextResponse.json({ message: voice.error }, { status: 400 });
    }

    row = voice.row;
    title = "She sent you a voice note";
  } else {
    const text = typeof payload.body === "string" ? payload.body.trim() : "";

    if (!text || text.length > MESSAGE_MAX) {
      return NextResponse.json({ message: `Messages can be 1 to ${MESSAGE_MAX} characters.` }, { status: 400 });
    }

    row = { sender: "her", body: text };
  }

  const db = supabaseAdmin();

  // Preserve the existing reply-to-message feature.
  const reply = await resolveReplyTo(db, payload);

  if ("error" in reply) {
    return NextResponse.json({ message: reply.error }, { status: 400 });
  }

  if (reply.id) row.reply_to_id = reply.id;

  // Link this message to a specific published Love Letter.
  const letterId = payload.reply_to_letter_id;

  if (letterId !== undefined && letterId !== null) {
    if (typeof letterId !== "string" || !isUuid(letterId)) {
      return NextResponse.json({ message: "That Love Letter reference is invalid." }, { status: 400 });
    }

    const now = new Date().toISOString();

    const { data: letter, error: letterError } = await db
      .from("letters")
      .select("id, title")
      .eq("id", letterId)
      .or(`status.eq.published,and(status.eq.scheduled,publish_at.lte.${now})`)
      .maybeSingle();

    if (letterError) {
      console.error("[chat] Love Letter validation failed:", letterError.message);
      return failed();
    }

    if (!letter) {
      return NextResponse.json({ message: "This Love Letter is not available to reply to." }, { status: 400 });
    }

    row.reply_to_letter_id = letter.id;
    replyLetterTitle = letter.title;
    title = "She replied to a Love Letter";
  }

  const { data, error } = await db
    .from("messages")
    .insert(row)
    .select(COLUMNS)
    .single();

  if (error || !data) {
    console.error("[chat] send failed:", error?.message);
    return failed();
  }

  // The message is already saved. A failed notification must not make her think it was not sent.
  const note = await db.from("notifications").insert({
    type: "message",
    title,
    ref_table: "messages",
    ref_id: data.id,
  });

  if (note.error) {
    console.error("[chat] notification failed:", note.error.message);
  }

  return NextResponse.json({
    message: {
      ...data,
      ...(replyLetterTitle
        ? { reply_to_letter_title: replyLetterTitle }
        : {}),
      ...(data.kind === "voice"
        ? { audio_url: `/api/private/voice/${data.id}` }
        : {}),
    },
  }, { status: 201 });
}

/** She has seen your replies: mark them as read. */
export async function PATCH(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ message: "Request blocked." }, { status: 403 });
  }

  const denied = requirePrivate(request);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return unavailable();

  const { error } = await supabaseAdmin()
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("sender", "admin")
    .is("read_at", null);

  if (error) {
    console.error("[chat] mark seen failed:", error.message);
    return failed();
  }

  return NextResponse.json({ ok: true });
}
