import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TABLES = ["messages", "surprises", "letters", "questions", "answers", "bucket_items", "notifications", "chat_visibility"] as const;

/**
 * Admin-only setup check. Open /api/admin/health in the browser while signed in to /admin.
 * Reports whether Supabase is connected, whether each table exists, and whether the
 * public (anonymous) key is locked out. It never returns keys or any stored content.
 */
export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) return denied;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: false, connected: false, problem: "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, then restart." }, { status: 503 });
  }

  const db = supabaseAdmin();
  const tables: Record<string, string> = {};
  for (const table of TABLES) {
    // chat_visibility has no "id" column (its key is "viewer").
    const column = table === "chat_visibility" ? "viewer" : "id";
    const { error, status } = await db.from(table).select(column, { count: "exact", head: true });
    tables[table] = error ? `problem: http ${status}` : "ok";
  }
  const missing = Object.entries(tables).filter(([, status]) => status !== "ok").map(([name]) => name);

  // The public key must NOT be able to read anything.
  let anonymousAccess: "blocked" | "OPEN - fix this" | "not checked (no anon key set)" = "not checked (no anon key set)";
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anonKey) {
    const anon = createClient(url, anonKey, { auth: { persistSession: false } });
    const { data, error } = await anon.from("messages").select("id").limit(1);
    anonymousAccess = error || !data || data.length === 0 ? "blocked" : "OPEN - fix this";
  }

  return NextResponse.json({
    ok: missing.length === 0 && anonymousAccess !== "OPEN - fix this",
    connected: true,
    tables,
    anonymousAccess,
    hint: missing.length ? "Some tables are missing. Run supabase/schema.sql in the Supabase SQL Editor." : undefined,
  });
}