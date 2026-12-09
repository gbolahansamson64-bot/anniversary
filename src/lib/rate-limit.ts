import "server-only";

const memory = new Map<string, { count: number; resetAt: number }>();

/**
 * Returns true when the caller has used up its attempts. Uses Upstash when configured
 * (shared across serverless instances), otherwise an in-memory counter.
 * Throws if the shared store is configured but unreachable, so callers can fail closed.
 */
export async function isRateLimited(key: string, windowMs: number, max: number) {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    const response = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([["INCR", key], ["EXPIRE", key, String(Math.ceil(windowMs / 1000))]]),
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Rate-limit store unavailable");
    const results = (await response.json()) as Array<{ result: number }>;
    return Number(results[0]?.result ?? max + 1) > max;
  }
  const now = Date.now();
  for (const [stored, entry] of memory) if (entry.resetAt <= now) memory.delete(stored);
  const entry = memory.get(key);
  if (!entry) { memory.set(key, { count: 1, resetAt: now + windowMs }); return false; }
  entry.count += 1;
  return entry.count > max;
}
