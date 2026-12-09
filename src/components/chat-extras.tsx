
"use client";

import { Mic, Pause, Play, RotateCcw, Send, Square, Trash2, X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ChatMessage } from "@/lib/message-types";
import { VOICE_BARS, VOICE_MAX_MS, VOICE_MIN_MS } from "@/lib/message-types";
import "./chat-extras.css";

/* Voice notes (recorder + player) and the confirmation dialog.
   Shared by her chat and the admin Messages page. Colours come from the page they sit in. */

export function formatDuration(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Looks like a waveform even for a voice note that has no stored bars. Always the same for the same seed. */
function fallbackPeaks(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  return Array.from({ length: VOICE_BARS }, (_, i) => {
    h = Math.imul(h ^ (i + 1), 16777619) >>> 0;
    return 24 + (h % 62);
  });
}

/** Turns the raw loudness samples taken while recording into VOICE_BARS bars (0-100). */
function toPeaks(samples: readonly number[]) {
  if (samples.length < 2) return [];
  const bars: number[] = [];
  for (let i = 0; i < VOICE_BARS; i += 1) {
    const from = Math.floor((i * samples.length) / VOICE_BARS);
    const to = Math.max(from + 1, Math.floor(((i + 1) * samples.length) / VOICE_BARS));
    bars.push(Math.max(...samples.slice(from, to)));
  }
  const top = Math.max(...bars, 0.01);
  return bars.map((value) => Math.max(10, Math.round((value / top) * 100)));
}

/** Cloudinary can convert on the fly: the same link ending in .mp3 plays everywhere. */
function mp3Fallback(src: string) {
  return src.includes("res.cloudinary.com") ? src.replace(/\.[a-z0-9]+(\?.*)?$/i, ".mp3") : null;
}

/* ───────────────────────── player ───────────────────────── */

export function VoiceNote({ src, durationMs, peaks, seed }: { src: string; durationMs: number; peaks?: readonly number[] | null; seed: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const triedFallback = useRef(false);
  const [source, setSource] = useState(src);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => { setSource(src); triedFallback.current = false; setFailed(false); }, [src]);

  const bars = useMemo(() => (peaks && peaks.length > 1 ? [...peaks] : fallbackPeaks(seed)), [peaks, seed]);
  const total = Math.max(1, durationMs) / 1000;
  const progress = Math.min(1, current / total);

  async function toggle() {
    const el = audio.current;
    if (!el) return;
    if (!el.paused) { el.pause(); return; }
    try { await el.play(); } catch { if (!triedFallback.current) onError(); else setFailed(true); }
  }

  function onError() {
    const fallback = mp3Fallback(src);
    if (!triedFallback.current && fallback && fallback !== source) { triedFallback.current = true; setSource(fallback); return; }
    setFailed(true);
  }

  function seek(event: React.MouseEvent<HTMLDivElement>) {
    const el = audio.current;
    if (!el) return;
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    try { el.currentTime = ratio * total; setCurrent(el.currentTime); } catch { /* not seekable yet */ }
  }

  return (
    <div className="cx-note">
      <audio
        ref={audio}
        className="cx-audio"
        src={source}
        preload="metadata"
        onPlay={(event) => {
          setPlaying(true);
          document.querySelectorAll<HTMLAudioElement>("audio.cx-audio").forEach((other) => { if (other !== event.currentTarget) other.pause(); });
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setCurrent(0); if (audio.current) audio.current.currentTime = 0; }}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onError={onError}
      />
      <button type="button" className="cx-play" onClick={() => void toggle()} aria-label={playing ? "Pause voice note" : "Play voice note"}>
        {playing ? <Pause size={15} fill="currentColor" aria-hidden /> : <Play size={15} fill="currentColor" aria-hidden />}
      </button>
      <div className="cx-wave" onClick={seek} aria-hidden>
        {bars.map((height, index) => <span key={index} className={index / bars.length < progress ? "on" : ""} style={{ height: `${Math.max(14, height)}%` }} />)}
      </div>
      <span className="cx-time">{failed ? "Can’t play" : formatDuration(playing || current > 0 ? current * 1000 : durationMs)}</span>
    </div>
  );
}

/* ───────────────────────── recorder ───────────────────────── */

type Phase = "idle" | "starting" | "recording" | "review" | "sending";
type Take = { url: string; blob: Blob; durationMs: number; peaks: number[] };

const MIME_CHOICES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
const pickMime = () => MIME_CHOICES.find((type) => typeof MediaRecorder.isTypeSupported === "function" && MediaRecorder.isTypeSupported(type)) ?? "";
const extensionFor = (type: string) => (type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm");

function microphoneMessage(problem: unknown) {
  const name = problem instanceof DOMException ? problem.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Microphone access is blocked. Allow it in your browser settings, then try again.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No microphone was found on this device.";
  if (name === "NotReadableError") return "The microphone is busy in another app. Close it and try again.";
  return "Couldn’t start the microphone. Please try again.";
}

async function uploadToCloudinary(signUrl: string, blob: Blob) {
  const signed = await fetch(signUrl, { method: "POST" });
  if (signed.status === 401) { window.location.reload(); throw new Error("signed-out"); }
  const sig = (await signed.json().catch(() => null)) as { uploadUrl?: string; apiKey?: string; timestamp?: number; folder?: string; signature?: string; message?: string } | null;
  if (!signed.ok || !sig?.uploadUrl || !sig.apiKey || !sig.signature || !sig.folder || !sig.timestamp) {
    throw new Error(typeof sig?.message === "string" ? sig.message : "upload-failed");
  }
  const form = new FormData();
  form.append("file", blob, `voice.${extensionFor(blob.type)}`);
  form.append("api_key", sig.apiKey);
  form.append("timestamp", String(sig.timestamp));
  form.append("folder", sig.folder);
  form.append("signature", sig.signature);
  const response = await fetch(sig.uploadUrl, { method: "POST", body: form });
  const uploaded = (await response.json().catch(() => null)) as { secure_url?: string; public_id?: string } | null;
  if (!response.ok || !uploaded?.secure_url || !uploaded.public_id) throw new Error("upload-failed");
  return { url: uploaded.secure_url, publicId: uploaded.public_id };
}

/**
 * Wrap the message box with this. While idle it renders `children(micButton)` (put the button where you like).
 * While recording / previewing it takes the place of the message box, then saves the voice note by itself.
 */
export function VoiceRecorder({
  signUrl,
  messageUrl,
  onSaved,
  tone = "her",
  replyToId = null,
  replyToLetterId = null,
  children,
}: {
  signUrl: string;
  messageUrl: string;
  onSaved: (message: ChatMessage) => void;
  tone?: "her" | "admin";
  /** When set, the saved voice note is sent as a reply to this message. */
  replyToId?: string | null;
  /** When set, the saved voice note is linked to this Love Letter. */
  replyToLetterId?: string | null;
  children: (mic: ReactNode) => ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [live, setLive] = useState<number[]>([]);
  const [take, setTake] = useState<Take | null>(null);

  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const samples = useRef<number[]>([]);
  const startedAt = useRef(0);
  const clock = useRef<number | null>(null);
  const meter = useRef<number | null>(null);
  const context = useRef<AudioContext | null>(null);
  const cancelled = useRef(false);
  const uploaded = useRef<{ url: string; publicId: string } | null>(null);
  const takeUrl = useRef<string | null>(null);
  const mounted = useRef(true);

  const release = useCallback(() => {
    if (clock.current !== null) { window.clearInterval(clock.current); clock.current = null; }
    if (meter.current !== null) { window.clearInterval(meter.current); meter.current = null; }
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    void context.current?.close().catch(() => undefined);
    context.current = null;
  }, []);

  const dropTake = useCallback(() => {
    if (takeUrl.current) URL.revokeObjectURL(takeUrl.current);
    takeUrl.current = null;
    uploaded.current = null;
    setTake(null);
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelled.current = true;
      if (recorder.current && recorder.current.state !== "inactive") { try { recorder.current.stop(); } catch { /* already stopped */ } }
      release();
      if (takeUrl.current) URL.revokeObjectURL(takeUrl.current);
    };
  }, [release]);

  const finish = useCallback((mimeType: string) => {
    const durationMs = Math.round(performance.now() - startedAt.current);
    release();
    if (cancelled.current || !mounted.current) return;
    const blob = new Blob(chunks.current, { type: mimeType || chunks.current[0]?.type || "audio/webm" });
    if (durationMs < VOICE_MIN_MS || blob.size === 0) {
      setPhase("idle");
      setError("That was too short. Hold on a little longer and try again.");
      return;
    }
    const url = URL.createObjectURL(blob);
    takeUrl.current = url;
    setTake({ url, blob, durationMs: Math.min(durationMs, VOICE_MAX_MS), peaks: toPeaks(samples.current) });
    setPhase("review");
  }, [release]);

  const stop = useCallback(() => {
    const active = recorder.current;
    if (active && active.state !== "inactive") active.stop();
  }, []);

  async function start() {
    setError("");
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError(window.isSecureContext ? "Voice notes aren’t supported in this browser." : "Voice notes need a secure (https) connection.");
      return;
    }
    dropTake();
    setPhase("starting");
    let media: MediaStream;
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (problem) {
      setPhase("idle");
      setError(microphoneMessage(problem));
      return;
    }
    if (!mounted.current) { media.getTracks().forEach((track) => track.stop()); return; }

    const mime = pickMime();
    let active: MediaRecorder;
    try {
      active = new MediaRecorder(media, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 48000 });
    } catch {
      media.getTracks().forEach((track) => track.stop());
      setPhase("idle");
      setError("This browser can’t record voice notes.");
      return;
    }
    stream.current = media;
    recorder.current = active;
    chunks.current = [];
    samples.current = [];
    cancelled.current = false;
    setLive([]);
    setElapsed(0);

    active.ondataavailable = (event) => { if (event.data.size > 0) chunks.current.push(event.data); };
    active.onerror = () => {
      cancelled.current = true;
      release();
      setPhase("idle");
      setError("Recording stopped unexpectedly. Please try again.");
    };
    active.onstop = () => finish(active.mimeType || mime);

    // A live loudness meter drives the moving bars (and the waveform saved with the voice note).
    try {
      const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Context) {
        const ctx = new Context();
        context.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        ctx.createMediaStreamSource(media).connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        meter.current = window.setInterval(() => {
          analyser.getByteTimeDomainData(data);
          let peak = 0;
          for (const value of data) peak = Math.max(peak, Math.abs(value - 128) / 128);
          const level = Math.min(1, peak * 2.4);
          samples.current.push(level);
          setLive((previous) => [...previous.slice(-31), level]);
        }, 90);
      }
    } catch { /* the meter is optional: recording still works without it */ }

    startedAt.current = performance.now();
    clock.current = window.setInterval(() => {
      const ms = performance.now() - startedAt.current;
      setElapsed(ms);
      if (ms >= VOICE_MAX_MS) stop();
    }, 200);
    active.start(250);
    setPhase("recording");
  }

  function cancel() {
    cancelled.current = true;
    stop();
    release();
    dropTake();
    setError("");
    setPhase("idle");
  }

  function reRecord() {
    dropTake();
    setPhase("idle");
    void start();
  }

  async function send() {
    if (!take || phase === "sending") return;
    setPhase("sending");
    setError("");
    try {
      // If the upload already worked and only saving failed, do not upload the same recording twice.
      if (!uploaded.current) uploaded.current = await uploadToCloudinary(signUrl, take.blob);
      const response = await fetch(messageUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "voice",
          audio_url: uploaded.current.url,
          audio_public_id: uploaded.current.publicId,
          audio_duration_ms: take.durationMs,
          audio_peaks: take.peaks,
          ...(replyToId ? { reply_to_id: replyToId } : {}),
          ...(replyToLetterId ? { reply_to_letter_id: replyToLetterId } : {}),
        }),
      });
      if (response.status === 401) { window.location.reload(); return; }
      const data = (await response.json().catch(() => null)) as { message?: ChatMessage | string } | null;
      if (!response.ok || !data || typeof data.message !== "object") throw new Error(typeof data?.message === "string" ? data.message : "save-failed");
      onSaved(data.message);
      dropTake();
      setPhase("idle");
    } catch (problem) {
      if (!mounted.current) return;
      setPhase("review");
      const text = problem instanceof Error ? problem.message : "";
      setError(
        text === "signed-out" ? "" :
        text === "upload-failed" || text === "Failed to fetch" || text === "" ? "Couldn’t upload your voice note. Check your connection, then tap Send again." :
        text === "save-failed" ? "The voice note was uploaded but didn’t send. Tap Send to try again." : text,
      );
    }
  }

  const adminTone = tone === "admin";
  const toneClass = adminTone ? " cx-admin" : "";
  const errorLine = error ? <p className={`cx-error${toneClass}`} role="alert">{error}</p> : null;

  if (phase === "idle" || phase === "starting") {
    const mic = (
      <button type="button" className={`cx-mic${toneClass}`} onClick={() => void start()} disabled={phase === "starting"} aria-label="Record a voice note">
        <Mic size={adminTone ? 16 : 17} aria-hidden />
      </button>
    );
    return <>{errorLine}{children(mic)}</>;
  }

  if (phase === "recording") {
    return (
      <div className={`cx-panel${toneClass}`} role="group" aria-label="Recording a voice note">
        <div className="cx-row">
          <button type="button" className="cx-btn" onClick={cancel} aria-label="Cancel recording"><X size={16} aria-hidden /></button>
          <span className="cx-dot" aria-hidden />
          <span className="cx-clock" role="timer">{formatDuration(elapsed)}</span>
          <div className="cx-live" aria-hidden>{live.map((level, index) => <span key={index} style={{ height: `${Math.max(12, level * 100)}%` }} />)}</div>
          <button type="button" className="cx-btn cx-primary" onClick={stop} aria-label="Stop recording"><Square size={13} fill="currentColor" aria-hidden /></button>
        </div>
      </div>
    );
  }

  const sending = phase === "sending";
  return (
    <div className={`cx-panel${toneClass}`} role="group" aria-label="Voice note preview">
      {errorLine}
      {take && <VoiceNote key={take.url} src={take.url} durationMs={take.durationMs} peaks={take.peaks} seed={take.url} />}
      <div className="cx-actions">
        <button type="button" className="cx-pill" onClick={cancel} disabled={sending}><Trash2 size={14} aria-hidden /> Discard</button>
        <button type="button" className="cx-pill" onClick={reRecord} disabled={sending}><RotateCcw size={14} aria-hidden /> Re-record</button>
        <button type="button" className="cx-pill cx-primary" onClick={() => void send()} disabled={sending}><Send size={14} aria-hidden /> {sending ? "Sending…" : "Send"}</button>
      </div>
    </div>
  );
}

/* ───────────────────────── confirmation dialog ───────────────────────── */

export function ConfirmDialog({ open, title, message, confirmLabel, busy = false, error = "", tone = "her", onConfirm, onCancel }: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  error?: string;
  tone?: "her" | "admin";
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelButton.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onCancel(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="cx-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
      <div className={`cx-dialog${tone === "admin" ? " cx-admin" : ""}`} role="alertdialog" aria-modal="true" aria-labelledby="cx-dialog-title" aria-describedby="cx-dialog-text">
        <h2 id="cx-dialog-title">{title}</h2>
        <p id="cx-dialog-text">{message}</p>
        {error && <p className="cx-dialog-error" role="alert">{error}</p>}
        <div className="cx-dialog-actions">
          <button type="button" className="cx-pill" ref={cancelButton} onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="cx-pill cx-primary" onClick={onConfirm} disabled={busy}>{busy ? "Clearing…" : confirmLabel}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
