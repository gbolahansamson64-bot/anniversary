
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin, requireAdmin } from "@/lib/admin-auth";
import { MESSAGE_COLUMNS as COLUMNS, MESSAGE_MAX } from "@/lib/message-types";
import { resolveReplyTo } from "@/lib/reply";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";
import { parseVoicePayload } from "@/lib/voice";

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

/** Load the conversation for the admin dashboard, including Love Letter context. */
export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return unavailable();

  try {
    const db = supabaseAdmin();

    const [messages, visibility] = await Promise.all([
      db
        .from("messages")
        .select(COLUMNS)
        .order("created_at", { ascending: false })
        .limit(300),
      db
        .from("chat_visibility")
        .select("cleared_at")
        .eq("viewer", "her")
        .maybeSingle(),
    ]);

    if (messages.error) {
      console.error("[admin messages] load failed:", messages.error.message);
      return failed();
    }

    if (visibility.error) {
      console.error(
        "[admin messages] visibility failed:",
        visibility.error.message
      );
      return failed();
    }

    const rows = messages.data ?? [];

    const letterIds = [
      ...new Set(
        rows
          .map((message) => message.reply_to_letter_id)
          .filter((id): id is string => Boolean(id))
      ),
    ];

    let letterTitles = new Map<string, string>();

    if (letterIds.length > 0) {
      const { data: letters, error: lettersError } = await db
        .from("letters")
        .select("id, title")
        .in("id", letterIds);

      if (lettersError) {
        console.error(
          "[admin messages] letter lookup failed:",
          lettersError.message
        );
        return failed();
      }

      letterTitles = new Map(
        (letters ?? []).map((letter) => [letter.id, letter.title])
      );
    }

    return NextResponse.json({
      messages: rows.reverse().map((message) => ({
        ...message,
        reply_to_letter_title: message.reply_to_letter_id
          ? letterTitles.get(message.reply_to_letter_id) ?? null
          : null,
        ...(message.kind === "voice"
          ? { audio_url: `/api/admin/messages/voice/${message.id}` }
          : {}),
      })),
      herClearedAt: visibility.data?.cleared_at ?? null,
    });
  } catch (error) {
    console.error("[admin messages] unexpected load error:", error);
    return failed();
  }
}

/** You reply to her, with text or a voice note. */
export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ message: "Request blocked." }, { status: 403 });
  }

  const denied = requireAdmin(request);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return unavailable();

  let payload: Record<string, unknown>;

  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object") throw new Error("not-an-object");
    payload = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ message: "Write a reply first." }, { status: 400 });
  }

  let row: Record<string, unknown>;

  if (payload.kind === "voice") {
    const voice = parseVoicePayload(payload, "admin");
    if ("error" in voice) {
      return NextResponse.json({ message: voice.error }, { status: 400 });
    }
    row = voice.row;
  } else {
    const text = typeof payload.body === "string" ? payload.body.trim() : "";

    if (!text || text.length > MESSAGE_MAX) {
      return NextResponse.json(
        { message: `Replies can be 1 to ${MESSAGE_MAX} characters.` },
        { status: 400 }
      );
    }

    row = { sender: "admin", body: text };
  }

  const db = supabaseAdmin();

  // Validate and attach the message this reply is responding to.
  const reply = await resolveReplyTo(db, payload);

  if ("error" in reply) {
    return NextResponse.json({ message: reply.error }, { status: 400 });
  }

  if (reply.id) {
    row.reply_to_id = reply.id;
  }

  const { data, error } = await db
    .from("messages")
    .insert(row)
    .select(COLUMNS)
    .single();

  if (error || !data) {
    console.error("[admin messages] reply failed:", error?.message);
    return failed();
  }

  return NextResponse.json(
    {
      message:
        data.kind === "voice"
          ? { ...data, audio_url: `/api/admin/messages/voice/${data.id}` }
          : data,
    },
    { status: 201 }
  );
}

/** Mark her messages as read. */
export async function PATCH(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ message: "Request blocked." }, { status: 403 });
  }

  const denied = requireAdmin(request);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return unavailable();

  const { error } = await supabaseAdmin()
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("sender", "her")
    .is("read_at", null);

  if (error) {
    console.error("[admin messages] mark read failed:", error.message);
    return failed();
  }

  return NextResponse.json({ ok: true });
}
