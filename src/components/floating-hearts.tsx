import type { CSSProperties } from "react";
import "./floating-hearts.css";

/* Same drifting hearts as the surprise letter page, shared so every screen has the same atmosphere. */
const FLOATERS = Array.from({ length: 16 }, (_, index) => ({
  left: (index * 37 + 11) % 96,
  size: 11 + ((index * 7) % 17),
  delay: -((index * 1.7) % 14),
  duration: 13 + ((index * 3) % 9),
  drift: (index % 2 ? 1 : -1) * (12 + ((index * 5) % 34)),
  glyph: index % 3 === 0 ? "♡" : "♥",
}));

/**
 * variant="phone": sits inside a phone card, behind its content (used on the password screen).
 * variant="page":  fixed to the whole screen, behind the content (used on the home page).
 */
export default function FloatingHearts({ variant = "page" }: { variant?: "phone" | "page" }) {
  return (
    <div className={`fh-layer fh-layer-${variant}`} aria-hidden="true">
      {FLOATERS.map((heart, index) => (
        <span
          key={index}
          style={{ left: `${heart.left}%`, fontSize: heart.size, animationDelay: `${heart.delay}s`, animationDuration: `${heart.duration}s`, "--drift": `${heart.drift}px` } as CSSProperties}
        >{heart.glyph}</span>
      ))}
    </div>
  );
}