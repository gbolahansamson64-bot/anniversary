"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookHeart, ChevronDown, Gem, HandHeart, Heart, House, Moon, Plane, Smile, Sparkles, Star, Sun, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./love-notes.css";

export type LoveNoteIcon = "heart" | "sparkles" | "plane" | "sun" | "smile" | "home" | "moon" | "book" | "prayer" | "gem" | "star";

export type LoveNote = {
  readonly title: string;
  readonly tag: string;
  readonly date: string;
  readonly icon: LoveNoteIcon;
  readonly summary: string;
  readonly body: readonly string[];
};

const ICONS: Record<LoveNoteIcon, LucideIcon> = {
  heart: Heart, sparkles: Sparkles, plane: Plane, sun: Sun, smile: Smile, home: House, moon: Moon, book: BookHeart, prayer: HandHeart, gem: Gem, star: Star,
};

function NoteCard({ note, index, open, onToggle, from }: { note: LoveNote; index: number; open: boolean; onToggle: () => void; from: string }) {
  const ref = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const Icon = ICONS[note.icon];
  const minutes = Math.max(1, Math.round(note.body.join(" ").split(/\s+/).length / 180));
  const panelId = `ln-panel-${index}`;

  // After the card has finished opening, bring it to the top so she can start reading right away.
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => ref.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" }), 480);
    return () => window.clearTimeout(timer);
  }, [open, reduceMotion]);

  return (
    <motion.article ref={ref} className={`ln-card${open ? " is-open" : ""}`} data-tone={index % 3} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06 }}>
      <button type="button" className="ln-head" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
        <span className="ln-badge" aria-hidden="true"><Icon size={22} strokeWidth={1.8} /></span>
        <span className="ln-copy">
          <span className="ln-tag">{note.tag}</span>
          <span className="ln-title">{note.title}</span>
          <span className="ln-summary">{note.summary}</span>
          <span className="ln-meta"><time>{note.date}</time><i aria-hidden="true" /><span>{minutes} min read</span></span>
        </span>
        <span className="ln-chevron" aria-hidden="true"><ChevronDown size={18} strokeWidth={2.2} /></span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={panelId} key="panel" className="ln-panel" role="region" aria-label={note.title} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
            <div className="ln-body">
              <div className="ln-rule" aria-hidden="true"><Heart size={13} fill="currentColor" strokeWidth={1.4} /></div>
              {note.body.map((paragraph, i) => (
                <motion.p key={i} className="ln-text" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 + i * 0.09, duration: 0.5 }}>{paragraph}</motion.p>
              ))}
              <motion.div className="ln-sign" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 + note.body.length * 0.09, duration: 0.6 }}>
                <small>Forever yours,</small>
                <span>{from} ❤️</span>
              </motion.div>
              <button type="button" className="ln-close" onClick={onToggle}>Close note <ChevronDown size={15} strokeWidth={2.4} style={{ transform: "rotate(180deg)" }} aria-hidden="true" /></button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

export default function LoveNotes({ notes, from }: { notes: readonly LoveNote[]; from: string }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="ln-wrap">
      <header className="ln-intro">
        <p className="ln-kicker">{notes.length} NOTES · JUST FOR YOU</p>
        <h3 className="ln-heading">Words I keep for you</h3>
        <p className="ln-sub">Little pieces of my heart, folded into words. Tap a note to open it.</p>
        <div className="ln-flourish" aria-hidden="true"><Heart size={12} fill="currentColor" strokeWidth={1.4} /></div>
      </header>
      {notes.map((note, index) => (
        <NoteCard key={note.title} note={note} index={index} from={from} open={openIndex === index} onToggle={() => setOpenIndex(openIndex === index ? null : index)} />
      ))}
      <p className="ln-foot">More notes are always on the way <Heart size={12} fill="currentColor" strokeWidth={1.4} aria-hidden="true" /></p>
    </div>
  );
}