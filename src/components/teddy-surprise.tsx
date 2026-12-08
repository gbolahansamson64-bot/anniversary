"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Heart, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "./teddy-surprise.css";

/* Change these words to whatever you want the bear to say. */
const WAITING_TEXT = "A little friend has something for you…";
const BUTTON_TEXT = "Take the heart 💗";
const GIVEN_TITLE = "I love you ❤️";
const GIVEN_TEXT = "Our fourth year is only the beginning. I choose you, today and every day after this. I love you more than my words could ever hold. 💗";

const BURST = Array.from({ length: 10 }, (_, i) => {
  const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
  const reach = 90 + (i % 3) * 22;
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach, size: 14 + (i % 4) * 4, delay: (i % 5) * 0.04 };
});

function Bear({ given, calm, onHeart }: { given: boolean; calm: boolean; onHeart: () => void }) {
  return (
    <svg className="ts-bear" viewBox="0 0 240 262" role="img" aria-label="A teddy bear holding out a big pink heart">
      <defs>
        <linearGradient id="ts-heart" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff7aa8" />
          <stop offset="1" stopColor="#e02c6d" />
        </linearGradient>
      </defs>
      <ellipse cx="120" cy="252" rx="70" ry="7" fill="rgba(0,0,0,.28)" />
      <motion.g animate={calm ? undefined : { y: [0, -4, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}>
        {/* ears */}
        <circle cx="68" cy="52" r="23" fill="#b9753f" /><circle cx="68" cy="52" r="12" fill="#e9bf98" />
        <circle cx="172" cy="52" r="23" fill="#b9753f" /><circle cx="172" cy="52" r="12" fill="#e9bf98" />
        {/* legs and body */}
        <ellipse cx="82" cy="236" rx="26" ry="17" fill="#b9753f" /><ellipse cx="82" cy="238" rx="12" ry="8" fill="#e9bf98" />
        <ellipse cx="158" cy="236" rx="26" ry="17" fill="#b9753f" /><ellipse cx="158" cy="238" rx="12" ry="8" fill="#e9bf98" />
        <ellipse cx="120" cy="188" rx="58" ry="58" fill="#c98a57" />
        <ellipse cx="120" cy="196" rx="36" ry="42" fill="#efcfaa" />
        {/* head */}
        <circle cx="120" cy="100" r="58" fill="#c98a57" />
        <ellipse cx="120" cy="118" rx="27" ry="21" fill="#f2d6b3" />
        <ellipse cx="120" cy="108" rx="8.5" ry="6" fill="#4a2c1d" />
        <path d="M120 114 v7 M120 121 q-8 8 -17 2 M120 121 q8 8 17 2" stroke="#4a2c1d" strokeWidth="2.6" strokeLinecap="round" fill="none" />
        <ellipse cx="84" cy="113" rx="10" ry="6.5" fill="#ff8fb3" opacity=".55" />
        <ellipse cx="156" cy="113" rx="10" ry="6.5" fill="#ff8fb3" opacity=".55" />
        <g className="ts-eyes">
          <circle cx="98" cy="92" r="6" fill="#2b1a12" /><circle cx="100" cy="90" r="2" fill="#fff" />
          <circle cx="142" cy="92" r="6" fill="#2b1a12" /><circle cx="144" cy="90" r="2" fill="#fff" />
        </g>
        {/* arms reaching to the heart */}
        <ellipse cx="82" cy="176" rx="15" ry="34" fill="#b9753f" transform="rotate(-38 82 176)" />
        <ellipse cx="158" cy="176" rx="15" ry="34" fill="#b9753f" transform="rotate(38 158 176)" />
        {/* the heart */}
        <g transform="translate(120 190)">
          <motion.g
            className="ts-heart-hit"
            onClick={onHeart}
            animate={given ? { scale: 1.9, y: -64 } : calm ? { scale: 1 } : { scale: [1, 1.1, 1, 1.07, 1] }}
            transition={given ? { type: "spring", stiffness: 120, damping: 14 } : { duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          >
            <path d="M0 36 C-48 4 -36 -32 -15 -28 C-6 -26 0 -18 0 -13 C0 -18 6 -26 15 -28 C36 -32 48 4 0 36 Z" fill="url(#ts-heart)" stroke="#b81e57" strokeWidth="1.5" />
            <path d="M-26 -14 C-22 -22 -14 -22 -11 -19" stroke="#fff" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" fill="none" />
          </motion.g>
        </g>
        {/* paws on top of the heart */}
        {!given && <><circle cx="98" cy="200" r="11" fill="#b9753f" /><circle cx="142" cy="200" r="11" fill="#b9753f" /></>}
      </motion.g>
    </svg>
  );
}

export default function TeddySurprise({ open, onClose }: { open: boolean; onClose: () => void }) {
  const calm = Boolean(useReducedMotion());
  const [given, setGiven] = useState(false);
  const [round, setRound] = useState(0);

  // Start fresh each time the box is opened (only when `open` changes, not on every re-render of the page).
  useEffect(() => { if (open) setGiven(false); }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function give() { if (given) return; setGiven(true); setRound((value) => value + 1); }

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="ts-backdrop" role="dialog" aria-modal="true" aria-label="A little surprise" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <button type="button" className="ts-close" aria-label="Close" onClick={(event) => { event.stopPropagation(); onClose(); }}><X size={18} /></button>
          <div className="ts-card" onClick={(event) => event.stopPropagation()}>
            <div className="ts-scene">
              <Bear given={given} calm={calm} onHeart={give} />
              {given && BURST.map((item, index) => (
                <motion.span key={`${round}-${index}`} className="ts-burst" initial={{ opacity: 0, x: 0, y: -40, scale: 0.3 }} animate={{ opacity: [0, 1, 0], x: item.x, y: item.y - 40, scale: 1 }} transition={{ duration: 1.5, delay: item.delay, ease: "easeOut" }}>
                  <Heart size={item.size} fill="currentColor" />
                </motion.span>
              ))}
            </div>
            <AnimatePresence mode="wait">
              {given ? (
                <motion.div key="given" className="ts-copy" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
                  <h3>{GIVEN_TITLE}</h3>
                  <p>{GIVEN_TEXT}</p>
                  <button type="button" className="ts-again" onClick={() => setGiven(false)}>Again 💗</button>
                </motion.div>
              ) : (
                <motion.div key="waiting" className="ts-copy" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <p>{WAITING_TEXT}</p>
                  <button type="button" className="ts-give" onClick={give}>{BUTTON_TEXT}</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}