"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Headphones, Heart, Music, VolumeX, X } from "lucide-react";
import { type CSSProperties, type UIEvent, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useBackgroundMusic } from "./background-music";
import "./surprise-letter.css";

/* ───────────────────────── The letter ───────────────────────── */

type LetterBlock = { text: string; variant?: "emphasis" };

const WHISPER = "I have something special to tell you, my love...";
const HEADLINE = "FOUR YEARS OF YOU, MY FAVOURITE HUMAN. ❤️🥹";

const LETTER: readonly LetterBlock[] = [
  { text: "My love, if someone had told me four years ago that one person could become such an important part of my world, I probably wouldn't have understood it until I met you." },
  { text: "Four years later, here I am, still fascinated by you, still finding new reasons to adore you, and still wondering how I got so incredibly lucky to have someone like you in my life. Sometimes I wish you could temporarily borrow my eyes, not just to admire your beauty, but to understand the magnitude of the admiration, affection, and tenderness I have for you. You are genuinely one of the most beautiful things life has introduced me to. ❤️" },
  { text: "Baby, I love the little things about you just as much as the obvious ones. Your random expressions, your beautiful laughter, your dramatic moments 😂, the way you talk, your playful nature, and even those tiny habits you probably don't realise I notice. There's something extraordinarily comforting about knowing that somewhere in this enormous world, there's a person whose happiness genuinely matters so much to me." },
  { text: "Four years have taught me that loving someone isn't simply about having beautiful moments together; it's about continually learning each other, choosing understanding over pride, and making a conscious effort to become better partners. I know I'm still growing, and I don't claim to have everything figured out, but I want you to experience a love that becomes more intentional, more reassuring, and more beautiful with time." },
  { text: "And sweetheart, I have dreams that I cannot wait to experience with you. I want the distance between Nigeria and Australia to eventually become a story we tell with laughter. I want spontaneous hugs, unnecessary kisses, playful arguments, shared breakfasts, random adventures, and the beautiful privilege of coming home to you. I want to watch you accomplish your dreams, celebrate your victories, and eventually stand before you on that special day when I get to call you my wife. Yes, I've already reserved a space in my imagination for that wedding gown. 😂💍❤️" },
  { text: "I hope you never question how much you mean to me. You're not someone I simply want around when life is convenient; you're someone I genuinely envision building a future with. I want to keep discovering you, keep making you laugh, keep giving you butterflies, and never become too comfortable to appreciate the extraordinary woman I have beside me." },
  { text: "My prayer is that God continually watches over you, blesses everything your hands touch, and gives you countless reasons to smile. I pray He continues to guide us, strengthen our understanding, and prepare us for all the beautiful things ahead." },
  { text: "And finally, my darling, if I could make one promise today, it would be that I never want to stop giving you reasons to feel loved. Not just through beautiful paragraphs, but through my actions, my patience, my consistency, and the little things I do every day." },
  { text: "Four years ago, I met someone. Today, I celebrate a woman I deeply admire, wholeheartedly adore, and sincerely hope to spend a lifetime with." },
  { text: "Happy 4th Anniversary, my beautiful girl. ❤️🥹", variant: "emphasis" },
  { text: "Here's to the memories we've made, the dreams we're chasing, and the countless beautiful moments still waiting for us." },
  { text: "I LOVE YOU, BABY. And trust me, I'm nowhere near finished loving you. 😭❤️", variant: "emphasis" },
  { text: "Forever looking forward to us.", variant: "emphasis" },
];

const SIGNATURE = "Your Gbolahan. ❤️";
const CLOSING = "No matter how many miles separate us, you will always have a home in my heart. ❤️";

/* ───────────────────── Music (no autoplay) ─────────────────────
 * Plays your song file when she taps the music button. Put the file at
 * public/audio/Christina perri -A Thousand years.mp3
 * If the file is missing or can't play, it falls back to a soft synthesised
 * lullaby (Web Audio API) so there is always something gentle playing.
 */

const MUSIC_SRC = "/audio/a-thousand-years.mp3";
const MUSIC_VOLUME = 0.45; // 0 = silent, 1 = full. Soft background level.

type Chord = { pad: number; notes: readonly number[] };
const CHORDS: readonly Chord[] = [
  { pad: 130.81, notes: [261.63, 329.63, 392.0, 523.25] }, // C
  { pad: 110.0, notes: [220.0, 261.63, 329.63, 440.0] }, // Am
  { pad: 87.31, notes: [174.61, 261.63, 349.23, 440.0] }, // F
  { pad: 98.0, notes: [196.0, 246.94, 293.66, 392.0] }, // G
];
const PATTERN = [0, 1, 2, 3, 2, 1, 2, 1] as const;
const STEP_SECONDS = 0.55;

function useMusic() {
  const [playing, setPlaying] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadesRef = useRef<Map<HTMLAudioElement, number>>(new Map());
  const gainsRef = useRef<Map<HTMLAudioElement, { ctx: AudioContext; gain: GainNode }>>(new Map());

  /** iPhones ignore audio.volume, so the song is routed through a Web Audio gain node to keep it soft there too. */
  const routeThroughGain = useCallback((audio: HTMLAudioElement) => {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "playback";
      const ctx = new Ctor();
      void ctx.resume();
      const source = ctx.createMediaElementSource(audio);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(ctx.destination);
      gainsRef.current.set(audio, { ctx, gain });
    } catch { /* fall back to audio.volume */ }
  }, []);

  /** Fades one audio element's volume; a new fade on the same element replaces the old one. */
  const fadeTo = useCallback((audio: HTMLAudioElement, to: number, ms: number, done?: () => void) => {
    const existing = fadesRef.current.get(audio);
    if (existing !== undefined) window.clearInterval(existing);
    const route = gainsRef.current.get(audio);
    const from = route ? route.gain.gain.value : audio.volume;
    const setLevel = (value: number) => { if (route) route.gain.gain.value = value; else audio.volume = value; };
    const steps = 20;
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setLevel(Math.min(1, Math.max(0, from + ((to - from) * i) / steps)));
      if (i >= steps) {
        window.clearInterval(id);
        fadesRef.current.delete(audio);
        done?.();
      }
    }, ms / steps);
    fadesRef.current.set(audio, id);
  }, []);

  const stopSynth = useCallback(() => {
    if (timerRef.current !== null) { window.clearInterval(timerRef.current); timerRef.current = null; }
    const ctx = ctxRef.current;
    const master = masterRef.current;
    if (ctx && master) {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
        master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      } catch { /* ignore */ }
      window.setTimeout(() => { void ctx.close().catch(() => undefined); }, 800);
    }
    ctxRef.current = null;
    masterRef.current = null;
  }, []);

  const startSynth = useCallback(() => {
    if (ctxRef.current) return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      void ctx.resume();

      const master = ctx.createGain();
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 2.2);

      const tone = ctx.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = 1800;

      const echo = ctx.createDelay(1);
      echo.delayTime.value = 0.38;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.32;

      tone.connect(master);
      tone.connect(echo);
      echo.connect(feedback);
      feedback.connect(echo);
      echo.connect(master);
      master.connect(ctx.destination);

      const playNote = (frequency: number, time: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(0.5, time + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + 1.8);
        osc.connect(gain);
        gain.connect(tone);
        osc.start(time);
        osc.stop(time + 1.9);
      };

      const playPad = (frequency: number, time: number, length: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(0.22, time + 1.2);
        gain.gain.linearRampToValueAtTime(0.0001, time + length + 0.8);
        osc.connect(gain);
        gain.connect(tone);
        osc.start(time);
        osc.stop(time + length + 0.9);
      };

      let nextTime = ctx.currentTime + 0.15;
      let step = 0;
      timerRef.current = window.setInterval(() => {
        while (nextTime < ctx.currentTime + 0.6) {
          const chord = CHORDS[Math.floor(step / PATTERN.length) % CHORDS.length];
          const position = step % PATTERN.length;
          if (position === 0) playPad(chord.pad, nextTime, PATTERN.length * STEP_SECONDS);
          playNote(chord.notes[PATTERN[position]], nextTime);
          step += 1;
          nextTime += STEP_SECONDS;
        }
      }, 120);

      ctxRef.current = ctx;
      masterRef.current = master;
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  }, []);

  const stop = useCallback(() => {
    stopSynth();
    const audio = audioRef.current;
    if (audio) {
      audioRef.current = null;
      fadeTo(audio, 0, 600, () => {
        audio.pause();
        const route = gainsRef.current.get(audio);
        if (route) { void route.ctx.close().catch(() => undefined); gainsRef.current.delete(audio); }
      });
    }
    setPlaying(false);
  }, [stopSynth, fadeTo]);

  const start = useCallback(() => {
    if (audioRef.current || ctxRef.current) return;
    const audio = new Audio(MUSIC_SRC);
    audio.loop = true;
    routeThroughGain(audio);
    if (!gainsRef.current.has(audio)) audio.volume = 0;
    audioRef.current = audio;
    audio.play()
      .then(() => {
        // Stopped before the song finished loading: shut it down quietly.
        if (audioRef.current !== audio) { audio.pause(); return; }
        fadeTo(audio, MUSIC_VOLUME, 2200);
        setPlaying(true);
      })
      .catch(() => {
        // Stopped on purpose, or the song file couldn't play: only fall back in the latter case.
        if (audioRef.current !== audio) return;
        audioRef.current = null;
        startSynth();
      });
  }, [fadeTo, routeThroughGain, startSynth]);

  const toggle = useCallback(() => {
    if (audioRef.current || ctxRef.current) stop(); else start();
  }, [start, stop]);

  useEffect(() => stop, [stop]);

  return { playing, toggle, stop };
}

/* ───────────────────────── Atmosphere ───────────────────────── */

const FLOATERS = Array.from({ length: 16 }, (_, index) => ({
  left: (index * 37 + 11) % 96,
  size: 11 + ((index * 7) % 17),
  delay: -((index * 1.7) % 14),
  duration: 13 + ((index * 3) % 9),
  drift: (index % 2 ? 1 : -1) * (12 + ((index * 5) % 34)),
  glyph: index % 3 === 0 ? "♡" : "♥",
}));

function FloatingHearts() {
  return (
    <div className="sl-floaters" aria-hidden="true">
      {FLOATERS.map((heart, index) => (
        <span
          key={index}
          style={{ left: `${heart.left}%`, fontSize: heart.size, animationDelay: `${heart.delay}s`, animationDuration: `${heart.duration}s`, "--drift": `${heart.drift}px` } as CSSProperties}
        >{heart.glyph}</span>
      ))}
    </div>
  );
}

const BURST = [-70, -42, -18, 6, 30, 56, 82];

/* ───────────────────────── Component ───────────────────────── */

type Stage = "sealed" | "opening" | "letter";

export default function SurpriseLetter({ open, onClose }: { open: boolean; onClose: () => void }) {
  const reduceMotion = useReducedMotion();
  const [stage, setStage] = useState<Stage>("sealed");
  const [progress, setProgress] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const { playing, toggle, stop } = useMusic();
  const { suspend: pauseBackgroundMusic, resume: resumeBackgroundMusic } = useBackgroundMusic();

  // The letter has its own song, so the app music steps aside while it is open.
  useEffect(() => {
    if (!open) return;
    pauseBackgroundMusic();
    return () => resumeBackgroundMusic();
  }, [open, pauseBackgroundMusic, resumeBackgroundMusic]);

  // Reset every time the surprise is opened, and lock the page behind it.
  useEffect(() => {
    if (!open) return;
    setStage("sealed");
    setProgress(0);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
      if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null; }
    };
  }, [open]);

  useEffect(() => { if (!open) stop(); }, [open, stop]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function openEnvelope() {
    if (stage !== "sealed") return;
    setStage("opening");
    timerRef.current = window.setTimeout(() => setStage("letter"), reduceMotion ? 450 : 2700);
  }

  function handleScroll(event: UIEvent<HTMLDivElement>) {
    const el = event.currentTarget;
    const max = el.scrollHeight - el.clientHeight;
    setProgress(max > 0 ? Math.min(1, el.scrollTop / max) : 0);
  }

  if (!open || typeof document === "undefined") return null;

  const inLetter = stage === "letter";

  return createPortal(
    <div className="sl-overlay" role="dialog" aria-modal="true" aria-label="Your anniversary surprise">
      <div className="sl-backdrop" aria-hidden="true" />
      <FloatingHearts />

      <div className="sl-progress" aria-hidden="true" style={{ opacity: inLetter ? 1 : 0 }}>
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>

      <div className="sl-topbar">
        <button type="button" className={`sl-pill${playing ? "" : " sl-pill-nudge"}`} onClick={toggle} aria-pressed={playing} aria-label={playing ? "Turn the music off" : "Play soft music"}>
          {playing ? <Music size={16} /> : <VolumeX size={16} />}
          <span>{playing ? "Music on" : "Music off"}</span>
        </button>
        <button type="button" className="sl-pill sl-pill-icon" onClick={onClose} aria-label="Close surprise" autoFocus>
          <X size={18} />
        </button>
      </div>

      <AnimatePresence mode="wait">
        {!inLetter ? (
          <motion.div
            key="envelope"
            className="sl-stage"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.06, filter: "blur(8px)" }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            <p className="sl-kicker">A LETTER FOR YOU</p>
            <h2 className="sl-whisper">{WHISPER}</h2>

            <motion.button
              type="button"
              className={`sl-music-nudge${playing ? " is-on" : ""}`}
              onClick={toggle}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.6 }}
              aria-pressed={playing}
            >
              {playing ? <Music size={17} /> : <Headphones size={17} />}
              <span>
                {playing
                  ? "Lovely… now tap the envelope 💌"
                  : "For the best experience, tap here to turn on the music 🎧"}
              </span>
            </motion.button>

            <div className={`sl-env-wrap${stage === "opening" ? " is-open" : ""}`}>
              <span className="sl-env-glow" aria-hidden="true" />
              <button type="button" className="sl-envelope" onClick={openEnvelope} aria-label="Tap to open the envelope" disabled={stage !== "sealed"}>
                <span className="sl-env-back" />
                <span className="sl-env-paper" aria-hidden="true">
                  <i /><i /><i /><b>♥</b>
                </span>
                <span className="sl-env-left" />
                <span className="sl-env-right" />
                <span className="sl-env-bottom" />
                <span className="sl-env-flap" />
                <span className="sl-env-seal" aria-hidden="true"><Heart size={18} fill="currentColor" strokeWidth={1.4} /></span>
              </button>
              <div className="sl-burst" aria-hidden="true">
                {BURST.map((x, index) => (
                  <span key={x} style={{ "--bx": `${x}px`, animationDelay: `${0.85 + index * 0.09}s` } as CSSProperties}>{index % 2 ? "♡" : "♥"}</span>
                ))}
              </div>
            </div>

            <p className={`sl-hint${stage === "opening" ? " is-hidden" : ""}`}>Tap the envelope to open it</p>
          </motion.div>
        ) : (
          <motion.div
            key="letter"
            ref={scrollRef}
            className="sl-scroll"
            onScroll={handleScroll}
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 0.8, 0.3, 1] }}
          >
            <article className="sl-paper">
              <span className="sl-tape" aria-hidden="true" />
              <span className="sl-corner sl-corner-a" aria-hidden="true">♡</span>
              <span className="sl-corner sl-corner-b" aria-hidden="true">♡</span>

              <header className="sl-header">
                <Heart className="sl-header-heart" size={22} fill="currentColor" strokeWidth={1.4} aria-hidden="true" />
                <p className="sl-script-line">{WHISPER}</p>
                <h2 className="sl-title">{HEADLINE}</h2>
                <div className="sl-divider" aria-hidden="true"><span /><i>♥</i><span /></div>
              </header>

              <div className="sl-body">
                {LETTER.map((block, index) => (
                  <motion.p
                    key={index}
                    className={`sl-p${block.variant === "emphasis" ? " sl-emphasis" : ""}${index === 0 ? " sl-first" : ""}`}
                    initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25, root: scrollRef }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                  >{block.text}</motion.p>
                ))}

                <motion.p
                  className="sl-signature"
                  initial={reduceMotion ? false : { opacity: 0, x: 14 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.6, root: scrollRef }}
                  transition={{ duration: 0.9, ease: "easeOut" }}
                >{SIGNATURE}</motion.p>
              </div>

              <motion.footer
                className="sl-closing"
                initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, amount: 0.5, root: scrollRef }}
                transition={{ duration: 0.9, ease: "easeOut" }}
              >
                <Heart size={20} fill="currentColor" strokeWidth={1.4} aria-hidden="true" />
                <p>{CLOSING}</p>
              </motion.footer>

              <button type="button" className="sl-back" onClick={onClose}>Back to our space</button>
            </article>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}