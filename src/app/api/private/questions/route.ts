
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

/** Load published questions and any answers she has submitted. */
export async function GET(request: NextRequest) {
  const denied = requirePrivate(request);
  if (denied) return noStore(denied);

  if (!isSupabaseConfigured()) return unavailable();

  try {
    const db = supabaseAdmin();

    const { data: questions, error } = await db
      .from("questions")
      .select("id, body, published_at")
      .eq("status", "published")
      .order("published_at", { ascending: false });

    if (error) {
      console.error("[private questions] load failed:", error.message);
      return failed();
    }

    const items = questions ?? [];

    if (items.length === 0) {
      return noStore(NextResponse.json({ questions: [] }));
    }

    const questionIds = items.map((question) => question.id);

    const { data: answers, error: answerError } = await db
      .from("answers")
      .select("id, question_id, body, created_at")
      .in("question_id", questionIds);

    if (answerError) {
      console.error(
        "[private questions] answers load failed:",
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
    console.error("[private questions] unexpected load error:", error);
    return failed();
  }
}

/** Save her answer to a published question. */
export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return noStore(
      NextResponse.json({ message: "Request blocked." }, { status: 403 })
    );
  }

  const denied = requirePrivate(request);
  if (denied) return noStore(denied);

  if (!isSupabaseConfigured()) return unavailable();

  const payload = await readPayload(request);

  if (!payload || !validId(payload.question_id)) {
    return noStore(
      NextResponse.json(
        { message: "A valid question ID is required." },
        { status: 400 }
      )
    );
  }

  const body = typeof payload.body === "string" ? payload.body.trim() : "";

  if (!body || body.length > 5000) {
    return noStore(
      NextResponse.json(
        { message: "Answers must be 1 to 5000 characters." },
        { status: 400 }
      )
    );
  }

  try {
    const db = supabaseAdmin();
    const questionId = payload.question_id.trim();

    const { data: question, error: questionError } = await db
      .from("questions")
      .select("id")
      .eq("id", questionId)
      .eq("status", "published")
      .maybeSingle();

    if (questionError) {
      console.error(
        "[private questions] question lookup failed:",
        questionError.message
      );
      return failed();
    }

    if (!question) {
      return noStore(
        NextResponse.json(
          { message: "This question is no longer available." },
          { status: 404 }
        )
      );
    }

    const { data: existingAnswer, error: lookupError } = await db
      .from("answers")
      .select("id")
      .eq("question_id", questionId)
      .maybeSingle();

    if (lookupError) {
      console.error(
        "[private questions] answer lookup failed:",
        lookupError.message
      );
      return failed();
    }

    if (existingAnswer) {
      return noStore(
        NextResponse.json(
          { message: "You have already answered this question." },
          { status: 409 }
        )
      );
    }

    const { data: answer, error: insertError } = await db
      .from("answers")
      .insert({
        question_id: questionId,
        body,
      })
      .select("id, question_id, body, created_at")
      .single();

    if (insertError || !answer) {
      console.error(
        "[private questions] answer save failed:",
        insertError?.message
      );

      if (insertError?.code === "23505") {
        return noStore(
          NextResponse.json(
            { message: "You have already answered this question." },
            { status: 409 }
          )
        );
      }

      return failed();
    }

    // Notifications are helpful, but should not undo a successfully saved answer.
    const { error: notificationError } = await db
      .from("notifications")
      .insert({
        type: "answer",
        title: "Tunmise ❤️ answered a question",
        ref_table: "questions",
        ref_id: questionId,
      });

    if (notificationError) {
      console.error(
        "[private questions] notification creation failed:",
        notificationError.message
      );
    }

    return noStore(NextResponse.json({ answer }, { status: 201 }));
  } catch (error) {
    console.error("[private questions] unexpected submit error:", error);
    return failed();
  }
}
