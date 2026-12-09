import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
const COOKIE_NAME = "our-space-private-session";
const SESSION_SECONDS = 60 * 60 * 2;
function secret() { const value = process.env.SESSION_SECRET; if (!value || value.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters."); return value; }
function pinFingerprint() { const pin = process.env.PRIVATE_SPACE_PIN; if (!pin || !/^\d{4,12}$/.test(pin)) throw new Error("PRIVATE_SPACE_PIN must contain 4 to 12 digits."); return createHash("sha256").update(pin).digest("hex"); }
function signature(expiry: string) { return createHmac("sha256", secret()).update(`private:${expiry}:${pinFingerprint()}`).digest(); }
export function privateCookieName() { return COOKIE_NAME; }
export function privateSessionMaxAge() { return SESSION_SECONDS; }
export function createPrivateSessionToken() { const expiry = String(Math.floor(Date.now()/1000)+SESSION_SECONDS); return `${expiry}.${signature(expiry).toString("hex")}`; }
export function isValidPrivateSession(token?: string) { if (!token) return false; try { const [expiry,hex,extra]=token.split("."); if(!expiry||!hex||extra||!/^\d+$/.test(expiry)||Number(expiry)<=Date.now()/1000)return false; const expected=signature(expiry);const received=Buffer.from(hex,"hex");return received.length===expected.length&&timingSafeEqual(received,expected); } catch { return false; } }
