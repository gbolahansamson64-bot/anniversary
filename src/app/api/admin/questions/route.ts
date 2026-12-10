
import { type NextRequest, NextResponse } from "next/server";
import { hasSameOrigin, requireAdmin } from "@/lib/admin-auth";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type QuestionStatus = "draft" | "published";

const COLUMNS =
  "id, body, status, published_at, created_at, updated_at";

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

function validStatus(value: unknown): value is QuestionStatus {
  return value === "draft" || value === "published";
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

/** Load all questions and their corresponding answers for the admin. */
export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return noStore(denied);

  if (!isSupabaseConfigured()) return unavailable();

  try {
    const db = supabaseAdmin();

    const { data: questions, error } = await db
      .from("questions")
      .select(COLUMNS)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[admin questions] load failed:", error.message);
      return failed();
    }

    const items = questions ?? [];

    if (items.length === 0) {
      return noStore(NextResponse.json({ questions: [] }));
    }

    const questionIds = items.map((question) => question.id);

    const { data: answers, error: answerError } = await db
      .from("answers")
      .select("id, question_id, body, created_at, updated_at")
      .in("question_id", questionIds);

    if (answerError) {
      console.error(
        "[admin questions] answers load failed:",
        answerError.message
      );
      return failed();
    }

    const answerMap = new Map(
      (answers ?? []).map((answer) => [answer.question_id, answer])
    );

    const result = items.map((question) => ({
      ...question,
      answer: answerMap.get(question.id) ?? null,
    }));

    return noStore(NextResponse.json({ questions: result }));
  } catch (error) {
    console.error("[admin questions] unexpected load error:", error);
    return failed();
  }
}

/** Create a question as a draft or publish it immediately. */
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

  const body = typeof payload.body === "string" ? payload.body.trim() : "";
  const status = payload.status ?? "published";

  if (!body || body.length > 1000) {
    return noStore(
      NextResponse.json(
        { message: "Questions must be 1 to 1000 characters." },
        { status: 400 }
      )
    );
  }

  if (!validStatus(status)) {
    return noStore(
      NextResponse.json(
        { message: "Invalid question status." },
        { status: 400 }
      )
    );
  }

  try {
    const publishedAt =
      status === "published" ? new Date().toISOString() : null;

    const { data, error } = await supabaseAdmin()
      .from("questions")
      .insert({
        body,
        status,
        published_at: publishedAt,
      })
      .select(COLUMNS)
      .single();

    if (error || !data) {
      console.error("[admin questions] create failed:", error?.message);
      return failed();
    }

    return noStore(
      NextResponse.json({ question: { ...data, answer: null } }, { status: 201 })
    );
  } catch (error) {
    console.error("[admin questions] unexpected create error:", error);
    return failed();
  }
}

/** Edit a question or change it between draft and published. */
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
        { message: "A valid question ID is required." },
        { status: 400 }
      )
    );
  }

  try {
    const db = supabaseAdmin();
    const id = payload.id.trim();

    const { data: existing, error: lookupError } = await db
      .from("questions")
      .select(COLUMNS)
      .eq("id", id)
      .maybeSingle();

    if (lookupError) {
      console.error("[admin questions] lookup failed:", lookupError.message);
      return failed();
    }

    if (!existing) {
      return noStore(
        NextResponse.json(
          { message: "Question not found." },
          { status: 404 }
        )
      );
    }

    const updates: Record<string, unknown> = {};

    if (Object.prototype.hasOwnProperty.call(payload, "body")) {
      if (typeof payload.body !== "string") {
        return noStore(
          NextResponse.json(
            { message: "Invalid question." },
            { status: 400 }
          )
        );
      }

      const body = payload.body.trim();

      if (!body || body.length > 1000) {
        return noStore(
          NextResponse.json(
            { message: "Questions must be 1 to 1000 characters." },
            { status: 400 }
          )
        );
      }

      updates.body = body;
    }

    const nextStatus = payload.status ?? existing.status;

    if (!validStatus(nextStatus)) {
      return noStore(
        NextResponse.json(
          { message: "Invalid question status." },
          { status: 400 }
        )
      );
    }

    if (Object.prototype.hasOwnProperty.call(payload, "status")) {
      updates.status = nextStatus;

      if (nextStatus === "draft") {
        updates.published_at = null;
      } else if (existing.status !== "published" || !existing.published_at) {
        updates.published_at = new Date().toISOString();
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
      .from("questions")
      .update(updates)
      .eq("id", id)
      .select(COLUMNS)
      .single();

    if (error || !data) {
      console.error("[admin questions] update failed:", error?.message);
      return failed();
    }

    const { data: answer, error: answerError } = await db
      .from("answers")
      .select("id, question_id, body, created_at, updated_at")
      .eq("question_id", id)
      .maybeSingle();

    if (answerError) {
      console.error(
        "[admin questions] updated answer lookup failed:",
        answerError.message
      );
      return failed();
    }

    return noStore(
      NextResponse.json({
        question: { ...data, answer: answer ?? null },
      })
    );
  } catch (error) {
    console.error("[admin questions] unexpected update error:", error);
    return failed();
  }
}
