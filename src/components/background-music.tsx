"use client";

import { VolumeX } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { backgroundMusic } from "@/config/music";
import "./background-music.css";

type MusicApi = {
  /** Call inside a tap handler (before any await) so the browser allows sound later. Plays silently. */
  prime: () => void;
  /** Undo prime() when unlocking failed. */
  cancel: () => void;
  /** She is inside the app: fade the music in. Safe to call more than once. */
  start: () => void;
  /** Temporarily pause for something with its own sound (the surprise letter). */
  suspend: () => void;
  resume: () => void;
};

const noop = () => undefined;
const MusicContext = createContext<MusicApi>({ prime: noop, cancel: noop, start: noop, suspend: noop, resume: noop });
export function useBackgroundMusic() { return useContext(MusicContext); }

const MUTE_KEY = "our-space-music-muted";
const TRACKS = backgroundMusic.tracks;

/*
 * Volume is controlled through a Web Audio gain node, because iPhones ignore audio.volume
 * (so fades and "soft" volume would not work there). The audio session is set to "playback"
 * so the iPhone silent switch does not mute it.
 */
export function MusicProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const fadeRef = useRef(0);
  const targetRef = useRef(-1);
  const indexRef = useRef(0);
  const failedRef = useRef(0);
  const mutedRef = useRef(false);
  const suspendedRef = useRef(false);
  const wantedRef = useRef(false);
  const pausedByHideRef = useRef(false);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [unavailable, setUnavailable] = useState(TRACKS.length === 0);

  // Remember if she switched the music off last time.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(MUTE_KEY) === "1";
      mutedRef.current = saved;
      setMuted(saved);
    } catch { /* storage unavailable */ }
  }, []);

  /** Only called from a tap, because iOS and Chrome only let an audio context start from a user gesture. */
  const ensureGraph = useCallback((audio: HTMLAudioElement) => {
    if (gainRef.current) return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "playback";
      const ctx = new Ctor();
      const source = ctx.createMediaElementSource(audio);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(ctx.destination);
      ctxRef.current = ctx;
      gainRef.current = gain;
    } catch { /* fall back to audio.volume */ }
  }, []);

  const getLevel = useCallback(() => {
    const gain = gainRef.current;
    if (gain) return gain.gain.value;
    return audioRef.current?.volume ?? 0;
  }, []);

  const setLevel = useCallback((value: number) => {
    const clamped = Math.min(1, Math.max(0, value));
    const gain = gainRef.current;
    if (gain) gain.gain.value = clamped;
    else if (audioRef.current) audioRef.current.volume = clamped;
  }, []);

  const fadeTo = useCallback((target: number, ms: number, done?: () => void) => {
    cancelAnimationFrame(fadeRef.current);
    targetRef.current = target;
    const from = getLevel();
    const began = performance.now();
    const step = (time: number) => {
      const progress = ms <= 0 ? 1 : Math.min(1, (time - began) / ms);
      setLevel(from + (target - from) * progress);
      if (progress < 1) fadeRef.current = requestAnimationFrame(step);
      else done?.();
    };
    fadeRef.current = requestAnimationFrame(step);
  }, [getLevel, setLevel]);

  const loadTrack = useCallback((index: number) => {
    const audio = audioRef.current;
    if (!audio || TRACKS.length === 0) return;
    indexRef.current = ((index % TRACKS.length) + TRACKS.length) % TRACKS.length;
    audio.src = TRACKS[indexRef.current];
  }, []);

  const play = useCallback((gesture = false) => {
    const audio = audioRef.current;
    if (!audio || TRACKS.length === 0 || mutedRef.current || suspendedRef.current) return;
    if (gesture) ensureGraph(audio);
    if (!audio.getAttribute("src")) loadTrack(indexRef.current);
    if (audio.paused) setLevel(0);
    const ctx = ctxRef.current;
    if (ctx && ctx.state !== "running") void ctx.resume().catch(() => undefined);
    const attempt = audio.play();
    const onSuccess = () => {
      setBlocked(false);
      if (targetRef.current !== backgroundMusic.volume && getLevel() < backgroundMusic.volume - 0.01) fadeTo(backgroundMusic.volume, backgroundMusic.fadeInSeconds * 1000);
      // If the audio context could not wake up without a tap (iPhone after the app was in the background), ask for a tap.
      window.setTimeout(() => {
        const current = ctxRef.current;
        if (current && current.state !== "running") setBlocked(true);
      }, 450);
    };
    if (attempt) attempt.then(onSuccess).catch(() => setBlocked(true));
    else onSuccess();
  }, [ensureGraph, fadeTo, getLevel, loadTrack, setLevel]);

  const prime = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || TRACKS.length === 0 || mutedRef.current) return;
    ensureGraph(audio);
    if (!audio.getAttribute("src")) loadTrack(indexRef.current);
    setLevel(0);
    const ctx = ctxRef.current;
    if (ctx) void ctx.resume().catch(() => undefined);
    void audio.play().catch(() => undefined);
  }, [ensureGraph, loadTrack, setLevel]);

  const cancel = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || wantedRef.current) return;
    cancelAnimationFrame(fadeRef.current);
    targetRef.current = -1;
    audio.pause();
    setLevel(0);
  }, [setLevel]);

  const start = useCallback(() => {
    wantedRef.current = true;
    setVisible(true);
    play();
  }, [play]);

  const suspend = useCallback(() => {
    suspendedRef.current = true;
    const audio = audioRef.current;
    if (!audio || audio.paused) return;
    fadeTo(0, 500, () => audio.pause());
  }, [fadeTo]);

  const resume = useCallback(() => {
    suspendedRef.current = false;
    if (wantedRef.current) play();
  }, [play]);

  function remember(value: boolean) {
    mutedRef.current = value;
    setMuted(value);
    try { window.localStorage.setItem(MUTE_KEY, value ? "1" : "0"); } catch { /* storage unavailable */ }
  }

  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    const audible = !audio.paused && (!ctxRef.current || ctxRef.current.state === "running");
    if (audible) {
      remember(true);
      fadeTo(0, 500, () => audio.pause());
    } else {
      remember(false);
      play(true);
    }
  }

  // If the browser blocked autoplay (for example she opened the app already signed in), her first tap starts it.
  // iPhones only count "click" and "touchend" as a real tap for sound.
  useEffect(() => {
    if (!visible || !blocked || muted) return;
    const onTap = (event: Event) => {
      if ((event.target as Element | null)?.closest?.(".bgm-toggle")) return;
      play(true);
    };
    window.addEventListener("click", onTap);
    window.addEventListener("touchend", onTap);
    return () => {
      window.removeEventListener("click", onTap);
      window.removeEventListener("touchend", onTap);
    };
  }, [visible, blocked, muted, play]);

  // Pause while the app is in the background, pick up again when she returns.
  useEffect(() => {
    const onVisibility = () => {
      const audio = audioRef.current;
      if (!audio) return;
      if (document.hidden) {
        if (!audio.paused) { pausedByHideRef.current = true; audio.pause(); }
      } else if (pausedByHideRef.current) {
        pausedByHideRef.current = false;
        if (wantedRef.current) { targetRef.current = -1; play(); }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [play]);

  const handleEnded = () => {
    const audio = audioRef.current;
    if (!audio || TRACKS.length < 2) return;
    loadTrack(indexRef.current + 1);
    void audio.play().catch(() => undefined);
  };

  const handleError = () => {
    if (process.env.NODE_ENV !== "production") console.warn(`[music] Could not load ${TRACKS[indexRef.current]}. Check that the file is in /public/audio/ and the name matches src/config/music.ts exactly.`);
    failedRef.current += 1;
    if (failedRef.current >= TRACKS.length) { setUnavailable(true); return; }
    loadTrack(indexRef.current + 1);
    play();
  };

  const api = useMemo<MusicApi>(() => ({ prime, cancel, start, suspend, resume }), [prime, cancel, start, suspend, resume]);

  return (
    <MusicContext.Provider value={api}>
      {children}
      <audio ref={audioRef} preload="none" loop={TRACKS.length === 1} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onPlaying={() => { failedRef.current = 0; }} onEnded={handleEnded} onError={handleError} />
      {visible && !unavailable ? (
        <button type="button" className={`bgm-toggle${playing && !blocked ? " is-playing" : ""}${blocked && !muted ? " is-blocked" : ""}`} onClick={toggle} aria-pressed={playing && !blocked} aria-label={playing && !blocked ? "Turn the music off" : "Turn the music on"}>
          {playing && !blocked ? <span className="bgm-bars" aria-hidden="true"><i /><i /><i /></span> : <VolumeX size={18} strokeWidth={2} aria-hidden="true" />}
        </button>
      ) : null}
    </MusicContext.Provider>
  );
}