
/** Shared by the server routes and both chat screens. Safe to import anywhere. */
export type ChatMessage = {
  id: string;
  sender: "her" | "admin";
  body: string;
  kind: "text" | "voice";
  audio_url: string | null;
  audio_duration_ms: number | null;
  audio_peaks: number[] | null;
  reply_to_id: string | null;
  reply_to_letter_id: string | null;
  /** Title of the Love Letter this message replies to, supplied by the admin API. */
  reply_to_letter_title?: string | null;
  read_at: string | null;
  created_at: string;
};

export const MESSAGE_MAX = 2000;

/** The columns both chat routes return. */
export const MESSAGE_COLUMNS =
  "id, sender, body, kind, audio_url, audio_duration_ms, audio_peaks, reply_to_id, reply_to_letter_id, read_at, created_at";

export const VOICE_BODY = "Voice note";
export const VOICE_MAX_MS = 120_000;
export const VOICE_MIN_MS = 700;
export const VOICE_BARS = 40;

/** Cloudinary folder for voice notes. */
export const VOICE_FOLDER = "our-space/voice";
