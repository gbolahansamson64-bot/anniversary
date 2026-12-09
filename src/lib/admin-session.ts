import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Admin sessions are completely separate from her PIN sessions:
 * a different cookie, a different secret, and a different signed payload prefix.
 * Her cookie can never be accepted here, and the other way round.
 */
const COOKIE_NAME = "our-space-admin";
const SESSION_SECONDS = 60 * 60 * 24; // 24 hours

function secret() {
  const value = process.env.ADMIN_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("ADMIN_SESSION_SECRET must be at least 32 characters.");
  if (value === process.env.SESSION_SECRET) throw new Error("ADMIN_SESSION_SECRET must be different from SESSION_SECRET.");
  return value;
}

function sign(expiry: string) {
  return createHmac("sha256", secret()).update(`admin:${expiry}`).digest();
}

export function adminCookieName() { return COOKIE_NAME; }
export function adminSessionMaxAge() { return SESSION_SECONDS; }

export function createAdminToken() {
  const expiry = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  return `${expiry}.${sign(expiry).toString("hex")}`;
}

export function isValidAdminToken(token?: string) {
  if (!token) return false;
  try {
    const [expiry, signature, extra] = token.split(".");
    if (!expiry || !signature || extra || !/^\d+$/.test(expiry) || Number(expiry) < Date.now() / 1000) return false;
    const expected = sign(expiry);
    const received = Buffer.from(signature, "hex");
    return received.length === expected.length && timingSafeEqual(received, expected);
  } catch {
    return false; // misconfigured secret: nobody gets in
  }
}
