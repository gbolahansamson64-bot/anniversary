import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reads the optional `reply_to_id` from a chat payload and checks that it really is an existing message.
 * Returns the id to store (or null for a normal message), or an error text to send back with a 400.
 */
export async function resolveReplyTo(db: SupabaseClient, payload: Record<string, unknown>): Promise<{ id: string | null } | { error: string }> {
  const raw = payload.reply_to_id;
  if (raw === undefined || raw === null || raw === "") return { id: null };
  if (typeof raw !== "string" || !UUID.test(raw)) return { error: "That reply couldn’t be matched to a message." };
  const { data, error } = await db.from("messages").select("id").eq("id", raw).maybeSingle();
  if (error) { console.error("[chat] reply lookup failed:", error.message); return { error: "Something went wrong. Please try again." }; }
  if (!data) return { error: "The message you are replying to is no longer there." };
  return { id: raw };
}