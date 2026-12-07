"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BookHeart, ChevronDown, Gem, Gift, HandHeart, Heart, House, Infinity as InfinityIcon, MessageCircleHeart, Moon, Mountain, Plane, Smile, Sparkles, Star, Sun, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./our-journey.css";

export type JourneyIcon = "heart" | "sparkles" | "plane" | "sun" | "smile" | "home" | "moon" | "book" | "prayer" | "gem" | "star" | "message" | "gift" | "mountain";

export type JourneyMoment = {
  readonly date: string;
  readonly title: string;
  readonly teaser: string;
  readonly story: readonly string[];
  readonly icon: JourneyIcon;
  /** Optional image path (for example "/photos/first-trip.jpg" placed in /public). Shown when the moment is opened. */
  readonly photo?: string;
};

export type JourneyChapter = {
  readonly id: string;
  readonly label: string;
  readonly range: string;
  readonly title: string;
  readonly intro: string;
  readonly future?: boolean;
  readonly moments: readonly JourneyMoment[];
};

type Elapsed = { years: number; months: number; days: number; total: number };
type Anniversary = { dateTime: string; label: string } | null;

const ICONS: Record<JourneyIcon, LucideIcon> = {
  heart: Heart, sparkles: Sparkles, plane: Plane, sun: Sun, smile: Smile, home: House, moon: Moon, book: BookHeart, prayer: HandHeart, gem: Gem, star: Star, message: MessageCircleHeart, gift: Gift, mountain: Mountain,
};

const ORDINALS = ["ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN"];

function useCountUp(target: number, enabled: boolean, reduce: boolean) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    if (reduce || target === 0) { setValue(target); return; }
    let frame = 0;
    const start = performance.now();
    const length = 1400;
    const tick = (time: number) => {
      const progress = Math.min(1, (time - start) / length);
      setValue(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, enabled, reduce]);
  return value;
}

function MomentCard({ moment, index, open, onToggle }: { moment: JourneyMoment; index: number; open: boolean; onToggle: () => void }) {
  const ref = useRef<HTMLLIElement>(null);
  const reduceMotion = useReducedMotion();
  const Icon = ICONS[moment.icon];
  const panelId = `oj-panel-${moment.title.replace(/\W+/g, "-").toLowerCase()}-${index}`;

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => ref.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" }), 480);
    return () => window.clearTimeout(timer);
  }, [open, reduceMotion]);

  return (
    <motion.li ref={ref} className={`oj-moment${open ? " is-open" : ""}`} data-tone={index % 3} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.08 }}>
      <span className="oj-node" aria-hidden="true"><Icon size={16} strokeWidth={2} /></span>
      <div className="oj-card">
        <button type="button" className="oj-head" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
          <span className="oj-date">{moment.date}</span>
          <span className="oj-title">{moment.title}</span>
          <span className="oj-teaser">{moment.teaser}</span>
          <span className="oj-chevron" aria-hidden="true"><ChevronDown size={16} strokeWidth={2.4} /></span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div id={panelId} key="panel" className="oj-panel" role="region" aria-label={moment.title} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}>
              <div className="oj-body">
                {moment.photo ? <img className="oj-photo" src={moment.photo} alt={moment.title} loading="lazy" /> : null}
                {moment.story.map((paragraph, i) => (
                  <motion.p key={i} className="oj-text" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.14 + i * 0.09, duration: 0.45 }}>{paragraph}</motion.p>
                ))}
                <button type="button" className="oj-close" onClick={onToggle}>Close <ChevronDown size={14} strokeWidth={2.4} style={{ transform: "rotate(180deg)" }} aria-hidden="true" /></button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.li>
  );
}

export default function OurJourney({ chapters, dreams, elapsed, ready, now, anniversary, startLabel }: {
  chapters: readonly JourneyChapter[];
  dreams: readonly string[];
  elapsed: Elapsed;
  ready: boolean;
  now: Date | null;
  anniversary: Anniversary;
  startLabel: string;
}) {
  const reduceMotion = Boolean(useReducedMotion());
  const [selected, setSelected] = useState<number | null>(null);
  const [openMoment, setOpenMoment] = useState<number | null>(null);

  const futureIndex = chapters.findIndex((chapter) => chapter.future);
  const lastYearIndex = futureIndex === -1 ? chapters.length - 1 : Math.max(0, futureIndex - 1);
  const currentIndex = Math.min(elapsed.years, lastYearIndex);
  const activeIndex = selected ?? currentIndex;
  const chapter = chapters[activeIndex] ?? chapters[0];

  const total = useCountUp(elapsed.total, ready, reduceMotion);

  let daysUntil: number | null = null;
  if (now && anniversary) daysUntil = Math.max(0, Math.ceil((new Date(anniversary.dateTime).getTime() - now.getTime()) / 86_400_000));
  const progress = daysUntil === null ? 0 : Math.min(100, Math.max(0, ((365 - daysUntil) / 365) * 100));

  function pickChapter(index: number, button: HTMLButtonElement) {
    setSelected(index);
    setOpenMoment(null);
    button.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", inline: "center", block: "nearest" });
  }

  if (!chapter) return null;

  return (
    <div className="oj-wrap">
      <section className="oj-hero" aria-label="Time together">
        <p className="oj-kicker">TOGETHER SINCE {startLabel.toUpperCase()}</p>
        <div className="oj-total">
          <strong aria-label={ready ? `${elapsed.total.toLocaleString("en-US")} days` : "Counting days"}>{ready ? total.toLocaleString("en-US") : "—"}</strong>
          <span>days of loving you <InfinityIcon size={15} strokeWidth={2.2} aria-hidden="true" /></span>
        </div>
        <div className="oj-units">
          <div><strong>{ready ? elapsed.years : "—"}</strong><span>{elapsed.years === 1 ? "Year" : "Years"}</span></div>
          <div><strong>{ready ? elapsed.months : "—"}</strong><span>{elapsed.months === 1 ? "Month" : "Months"}</span></div>
          <div><strong>{ready ? elapsed.days : "—"}</strong><span>{elapsed.days === 1 ? "Day" : "Days"}</span></div>
        </div>
        {daysUntil !== null && anniversary ? (
          <div className="oj-next">
            <div className="oj-track" role="img" aria-label={`${Math.round(progress)} percent of the way to our next anniversary`}>
              <span className="oj-fill" style={{ width: `${progress}%` }} />
              <Heart className="oj-marker" size={16} fill="currentColor" strokeWidth={1.4} style={{ left: `${progress}%` }} />
            </div>
            <p>{daysUntil === 0 ? "Happy anniversary, my love ❤️" : <>{daysUntil} {daysUntil === 1 ? "day" : "days"} until our next anniversary <small>· {anniversary.label}</small></>}</p>
          </div>
        ) : null}
      </section>

      <div className="oj-tabs" role="tablist" aria-label="Chapters of our story">
        {chapters.map((item, index) => (
          <button key={item.id} type="button" role="tab" id={`oj-tab-${item.id}`} aria-selected={index === activeIndex} aria-controls="oj-chapter-panel" className={`oj-tab${index === activeIndex ? " is-active" : ""}`} onClick={(event) => pickChapter(index, event.currentTarget)}>
            {item.future ? <Heart size={12} fill="currentColor" strokeWidth={1.4} aria-hidden="true" /> : null}
            {item.label}
            {index === currentIndex && !item.future ? <i className="oj-now" title="Where we are now" aria-label="current chapter" /> : null}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={chapter.id} id="oj-chapter-panel" role="tabpanel" aria-labelledby={`oj-tab-${chapter.id}`} className="oj-chapter" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28 }}>
          <header className="oj-chapter-head">
            <p className="oj-eyebrow">{chapter.future ? "THE NEXT CHAPTER" : `CHAPTER ${ORDINALS[activeIndex] ?? activeIndex + 1}`} · {chapter.range}</p>
            <h3>{chapter.title}</h3>
            <p className="oj-intro">{chapter.intro}</p>
          </header>

          <ol className="oj-timeline">
            {chapter.moments.map((moment, index) => (
              <MomentCard key={moment.title} moment={moment} index={index} open={openMoment === index} onToggle={() => setOpenMoment(openMoment === index ? null : index)} />
            ))}
          </ol>

          {chapter.future ? (
            <section className="oj-dreams" aria-label="Dreams we are chasing">
              <h4>Dreams we&rsquo;re chasing</h4>
              <ul>{dreams.map((dream, index) => <li key={index}><Heart size={12} fill="currentColor" strokeWidth={1.4} aria-hidden="true" /><span>{dream}</span></li>)}</ul>
              <p className="oj-tbc">To be continued <InfinityIcon size={16} strokeWidth={2.2} aria-hidden="true" /></p>
            </section>
          ) : null}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}