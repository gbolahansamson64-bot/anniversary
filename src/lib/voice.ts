import "server-only";
import { createHash } from "node:crypto";
import { VOICE_BARS, VOICE_BODY, VOICE_FOLDER, VOICE_MAX_MS } from "@/lib/message-types";

/**
 * Voice notes are uploaded from the browser straight to Cloudinary with a short-lived SIGNATURE made here.
 * The Cloudinary API secret never leaves the server; the browser only receives the signature.
 */
export type VoiceUploadSignature = { uploadUrl: string; apiKey: string; timestamp: number; folder: string; signature: string };

export function signVoiceUpload(): VoiceUploadSignature | null {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !apiKey || !secret) return null;
  const timestamp = Math.floor(Date.now() / 1000);
  // Cloudinary signs the sorted "key=value" pairs of the upload parameters, followed by the secret.
  const signature = createHash("sha1").update(`folder=${VOICE_FOLDER}&timestamp=${timestamp}${secret}`).digest("hex");
  return { uploadUrl: `https://api.cloudinary.com/v1_1/${cloud}/video/upload`, apiKey, timestamp, folder: VOICE_FOLDER, signature };
}

export type VoiceRow = {
  sender: "her" | "admin";
  body: string;
  kind: "voice";
  audio_url: string;
  audio_public_id: string;
  audio_duration_ms: number;
  audio_peaks: number[] | null;
};

/**
 * Checks a voice-note message from the browser before it is saved. The audio link must really be
 * one of OUR Cloudinary voice uploads, so nobody can attach an arbitrary link to a message.
 */
export function parseVoicePayload(payload: Record<string, unknown>, sender: "her" | "admin"): { row: VoiceRow } | { error: string } {
  const bad = { error: "That voice note couldn’t be verified. Please record it again." };
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const url = typeof payload.audio_url === "string" ? payload.audio_url : "";
  const publicId = typeof payload.audio_public_id === "string" ? payload.audio_public_id : "";
  const duration = Math.round(Number(payload.audio_duration_ms));
  if (!cloud || !url || url.length > 500 || !publicId || publicId.length > 300) return bad;

  let parsed: URL;
  try { parsed = new URL(url); } catch { return bad; }
  const genuine =
    parsed.protocol === "https:" &&
    parsed.hostname === "res.cloudinary.com" &&
    parsed.pathname.startsWith(`/${cloud}/video/upload/`) &&
    publicId.startsWith(`${VOICE_FOLDER}/`) &&
    /^[\w\-./]+$/.test(publicId) &&
    !publicId.includes("..") &&
    parsed.pathname.includes(`/${publicId}`);
  if (!genuine) return bad;
  if (!Number.isFinite(duration) || duration < 300 || duration > VOICE_MAX_MS + 5000) return { error: "That voice note has an unexpected length." };

  let peaks: number[] | null = null;
  if (Array.isArray(payload.audio_peaks) && payload.audio_peaks.length > 0 && payload.audio_peaks.length <= VOICE_BARS) {
    const cleaned = payload.audio_peaks.map((value) => Math.max(0, Math.min(100, Math.round(Number(value)))));
    peaks = cleaned.every(Number.isFinite) ? cleaned : null;
  }
  return { row: { sender, body: VOICE_BODY, kind: "voice", audio_url: url, audio_public_id: publicId, audio_duration_ms: duration, audio_peaks: peaks } };
}