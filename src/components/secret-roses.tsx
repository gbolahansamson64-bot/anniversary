"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "./secret-roses.css";

/* ───────── Change any words here ───────── */
const QUESTIONS = [
  { ask: "Are you ready to see it?", yes: "Yes, show me", no: "Not yet", tease: "Take a breath… I’ll wait for you 🙈" },
  { ask: "Are you really, really sure?", yes: "I’m sure", no: "I’m nervous", tease: "Don’t be. It’s only me, loving you." },
  { ask: "Promise you’ll smile?", yes: "I promise 💗", no: "Maybe…", tease: "You’re already smiling. I know you." },
];
/* One note for each rose, in the same order as ROSES below */
const NOTES = [
  "Your laugh is still my favourite sound.",
  "Distance has never made me love you less.",
  "You make ordinary days feel special.",
  "I’m so proud of the woman you are.",
  "I would still choose you, every single time.",
];
const FINAL_TITLE = "These roses will never fade";
const FINAL_TEXT = "Just like what I feel for you, Tunmise. Until I can put real ones in your hands, keep these. I love you. 🌹";

const ROSES = [
  { x: 180, y: 92, s: 1.15 },
  { x: 90, y: 135, s: 1 },
  { x: 270, y: 135, s: 1 },
  { x: 130, y: 212, s: 0.95 },
  { x: 232, y: 212, s: 0.95 },
];
/* Rings of petals, outside first: [petal count, size, colour, turn] */
const RINGS = [[6, 1, "#f48fb1", 0], [5, 0.8, "#f06c9b", 34], [5, 0.6, "#e84c86", 8], [3, 0.42, "#d63a74", 50]] as const;

const FALLING = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 41 + 7) % 100, size: 9 + (i % 4) * 4, delay: -(i * 0.9), time: 8 + (i % 5) * 2,
}));

function Rose({ delay }: { delay: number }) {
  return (
    <>
      {RINGS.map(([count, size, colour, turn], ring) => (
        <g key={ring} className="sr-ring" style={{ animationDelay: `${delay + ring * 0.28}s` }}>
          {Array.from({ length: count }, (_, i) => (
            <path key={i} d="M0 4 C-30 -2 -34 -38 -8 -40 Q0 -34 8 -40 C34 -38 30 -2 0 4Z" fill={colour} stroke="#b92a62" strokeOpacity=".45"
              transform={`rotate(${turn + (360 / count) * i}) scale(${size})`} />
          ))}
        </g>
      ))}
      <path className="sr-ring" style={{ animationDelay: `${delay + 1.2}s` }} d="M-6 1 C-8 -8 8 -10 8 0 C8 8 -3 8 -2 1 C-1 -3 4 -2 3 1" fill="none" stroke="#ffd1e0" strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

export default function SecretRoses({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0); // 0-2 questions, 3 = the roses
  const [tease, setTease] = useState("");
  const [picked, setPicked] = useState<number | null>(null);
  const [read, setRead] = useState<number[]>([]);

  // Start from the first question every time it is opened.
  useEffect(() => {
    if (!open) return;
    setStep(0); setTease(""); setPicked(null); setRead([]);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function pick(index: number) {
    setPicked(index);
    setRead((current) => current.includes(index) ? current : [...current, index]);
  }

  if (typeof document === "undefined") return null;
  const question = QUESTIONS[step];
  const allRead = read.length === ROSES.length;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="sr-screen" role="dialog" aria-modal="true" aria-label="Another secret" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button type="button" className="sr-close" aria-label="Close" onClick={onClose}><X size={19} /></button>

          {question ? (
            <motion.div className="sr-ask" key={step} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
              <span className="sr-bud" aria-hidden="true">🌹</span>
              <h2>{question.ask}</h2>
              <button type="button" className="sr-yes" onClick={() => { setTease(""); setStep(step + 1); }}>{question.yes}</button>
              <button type="button" className="sr-no" onClick={() => setTease(question.tease)}>{question.no}</button>
              <p className="sr-tease" role="status">{tease}</p>
            </motion.div>
          ) : (
            <div className="sr-garden">
              <div className="sr-petals" aria-hidden="true">
                {FALLING.map((petal, i) => (
                  <i key={i} style={{ left: `${petal.left}%`, width: petal.size, height: petal.size, animationDelay: `${petal.delay}s`, animationDuration: `${petal.time}s` } as CSSProperties} />
                ))}
              </div>
              <h2>For you, my love</h2>
              <p className="sr-hint">{allRead ? "You found every one 💗" : `Tap each rose. ${read.length} of ${ROSES.length} opened`}</p>

              <svg className="sr-bouquet" viewBox="0 0 360 400">
                {ROSES.map((rose, i) => (
                  <path key={i} className="sr-stem" pathLength={1} d={`M180 370 Q${(rose.x + 180) / 2} 290 ${rose.x} ${rose.y}`} />
                ))}
                <path className="sr-leaf" d="M165 300 C110 305 82 270 76 246 C120 244 154 264 165 300Z M195 300 C250 305 278 270 284 246 C240 244 206 264 195 300Z" />
                <path className="sr-ribbon" d="M180 330 C140 305 135 350 180 338 C225 350 220 305 180 330Z M178 336 L158 385 M182 336 L204 385" />
                {ROSES.map((rose, i) => (
                  <g key={i} transform={`translate(${rose.x} ${rose.y}) scale(${rose.s})`}>
                    <g className={`sr-rose${picked === i ? " is-picked" : ""}`} role="button" tabIndex={0} aria-label={`Open rose ${i + 1}`}
                      onClick={() => pick(i)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pick(i); } }}>
                      <Rose delay={0.8 + i * 0.35} />
                      {!read.includes(i) && <text className="sr-tag" y="52" textAnchor="middle">💌</text>}
                    </g>
                  </g>
                ))}
              </svg>

              <div aria-live="polite">
                {picked !== null && <motion.p className="sr-note" key={picked} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>{NOTES[picked]}</motion.p>}
              </div>

              {allRead && (
                <motion.div className="sr-final" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.2 }}>
                  <h3>{FINAL_TITLE}</h3>
                  <p>{FINAL_TEXT}</p>
                </motion.div>
              )}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}