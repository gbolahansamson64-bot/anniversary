import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "our-space-session";
const SESSION_SECONDS = 60 * 60 * 24 * 14;

function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters.");
  return value;
}

export function sessionCookieName() { return COOKIE_NAME; }
export function sessionMaxAge() { return SESSION_SECONDS; }

export function createSessionToken() {
  const expiry = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = String(expiry);
  const signature = createHmac("sha256", secret()).update(payload).digest("hex");
  return `${payload}.${signature}`;
}

export function isValidSession(token?: string) {
  if (!token) return false;
  const [expiry, signature, extra] = token.split(".");
  if (!expiry || !signature || extra || !/^\d+$/.test(expiry) || Number(expiry) < Date.now() / 1000) return false;
  const expected = createHmac("sha256", secret()).update(expiry).digest();
  let received: Buffer;
  try { received = Buffer.from(signature, "hex"); } catch { return false; }
  return received.length === expected.length && timingSafeEqual(received, expected);
}
