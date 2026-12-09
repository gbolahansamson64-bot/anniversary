"use client";

import { CornerUpLeft, Mic, X } from "lucide-react";
import { type ReactNode, useRef } from "react";
import type { ChatMessage } from "@/lib/message-types";
import "./chat-reply.css";

/* "Reply to a message": the quote shown inside a bubble, the swipe / hover-button wrapper, and the bar
   above the message box. Shared by her chat and the admin Messages page. Colours come from the page they sit in. */

const SWIPE_TRIGGER = 64; // finger travel (px) that counts as "reply"
const SWIPE_MAX_SHOWN = 44; // how far the bubble is allowed to slide

/** One line of text standing in for a message (used by the quote and the reply bar). */
function Gist({ message }: { message: ChatMessage }) {
  if (message.kind === "voice") return <><Mic size={12} aria-hidden /> Voice note</>;
  return <>{message.body}</>;
}

/** The quoted message at the top of a bubble. Tap it to jump to the original. */
export function ReplyQuote({ original, name, onJump }: { original: ChatMessage | undefined; name: string; onJump: (id: string) => void }) {
  if (!original) {
    return <span className="rq is-gone"><span className="rq-text">Original message unavailable</span></span>;
  }
  return (
    <button type="button" className="rq" onClick={() => onJump(original.id)} aria-label={`Go to the message you replied to, from ${name}`}>
      <span className="rq-name">{name}</span>
      <span className="rq-text"><Gist message={original} /></span>
    </button>
  );
}

/** Wraps one bubble. Touch: swipe it to the right. Mouse: a Reply button appears when you point at it. */
export function ReplyRow({ mine, dataId, onReply, children }: { mine: boolean; dataId?: string; onReply: () => void; children: ReactNode }) {
  const slide = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ x: number; y: number; mode: "undecided" | "swipe" | "scroll"; dx: number } | null>(null);

  function paint(shown: number, progress: number, animate: boolean) {
    const el = slide.current;
    if (!el) return;
    el.style.transition = animate ? "transform .2s ease" : "none";
    el.style.transform = shown ? `translateX(${shown}px)` : "";
    el.style.setProperty("--swipe", String(progress));
  }

  function down(event: React.TouchEvent) {
    if (event.touches.length !== 1) { gesture.current = null; return; }
    gesture.current = { x: event.touches[0].clientX, y: event.touches[0].clientY, mode: "undecided", dx: 0 };
  }

  function move(event: React.TouchEvent) {
    const g = gesture.current;
    if (!g) return;
    const dx = event.touches[0].clientX - g.x;
    const dy = event.touches[0].clientY - g.y;
    if (g.mode === "undecided") {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      g.mode = dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.3 ? "swipe" : "scroll"; // up/down keeps scrolling the chat as normal
    }
    if (g.mode !== "swipe") return;
    g.dx = Math.max(0, dx);
    paint(Math.min(g.dx * 0.55, SWIPE_MAX_SHOWN), Math.min(1, g.dx / SWIPE_TRIGGER), false);
  }

  function up() {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.mode !== "swipe") return;
    paint(0, 0, true);
    if (g.dx >= SWIPE_TRIGGER) {
      try { navigator.vibrate?.(8); } catch { /* not supported */ }
      onReply();
    }
  }

  return (
    <div className={`msg-row ${mine ? "is-mine" : "is-theirs"}`} data-id={dataId} onTouchStart={down} onTouchMove={move} onTouchEnd={up} onTouchCancel={up}>
      <button type="button" className="msg-reply-btn" onClick={onReply} aria-label="Reply to this message" title="Reply"><CornerUpLeft size={14} aria-hidden /></button>
      <div className="msg-slide" ref={slide}>
        <span className="msg-swipe-hint" aria-hidden><CornerUpLeft size={15} /></span>
        {children}
      </div>
    </div>
  );
}

/** The bar above the message box while you are answering a particular message. */
export function ReplyBar({ original, name, onCancel }: { original: ChatMessage; name: string; onCancel: () => void }) {
  return (
    <div className="reply-bar" role="group" aria-label="Replying to a message">
      <span className="reply-bar-line" aria-hidden />
      <div className="reply-bar-copy">
        <strong>Replying to {name}</strong>
        <span><Gist message={original} /></span>
      </div>
      <button type="button" onClick={onCancel} aria-label="Cancel reply"><X size={15} aria-hidden /></button>
    </div>
  );
}

/** Scrolls to a message inside `box` and flashes it, so you can see which one was quoted. */
export function jumpToMessage(box: HTMLElement | null, id: string) {
  const row = box?.querySelector<HTMLElement>(`.msg-row[data-id="${CSS.escape(id)}"]`);
  if (!box || !row) return;
  row.scrollIntoView({ block: "center", behavior: "smooth" });
  row.classList.remove("is-flash");
  void row.offsetWidth; // restart the animation if it is tapped twice
  row.classList.add("is-flash");
  window.setTimeout(() => row.classList.remove("is-flash"), 1500);
}