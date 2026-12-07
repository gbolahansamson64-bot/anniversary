"use client";

import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "framer-motion";
import { CalendarHeart, Heart, Images, LockKeyhole, MessageCircleHeart, Settings, Sparkles, Star, Gift, X, ArrowLeft, ArrowRight, Send, ImagePlus, ArrowUpRight, Sun, Moon, Monitor, Clock } from "lucide-react";
import { useEffect, useState } from "react";
import AcrossTime from "./across-time";
import { useTheme, type ThemePreference } from "./theme-provider";
import HeartParticles from "./heart-particles";

type Relationship = {
  readonly girlfriendName: string; readonly yourName: string; readonly startDate: string; readonly greeting: string; readonly anniversaryMessage: string; readonly profileImage: string;
  readonly notes: readonly { readonly title: string; readonly date: string; readonly body: string }[];
  readonly milestones: readonly { readonly date: string; readonly title: string; readonly detail: string }[];
  readonly futureDreams: readonly string[];
};

const sections = [
  { id: "memories", title: "Our Memories", description: "The moments we keep", icon: Images },
  { id: "notes", title: "Love Notes", description: "Words from my heart", icon: Heart },
  { id: "journey", title: "Our Journey", description: "Every step of us", icon: CalendarHeart },
  { id: "surprises", title: "Surprises", description: "Little things for you", icon: Gift },
  { id: "chat", title: "Chat", description: "Just between us", icon: MessageCircleHeart },
  { id: "more", title: "More", description: "The rest of our world", icon: Star },
];

const RELATIONSHIP_TIME_ZONE = "Africa/Lagos";
const lagosPartsFormatter = new Intl.DateTimeFormat("en-US-u-nu-latn", {
  timeZone: RELATIONSHIP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

type ZonedParts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function getLagosParts(date: Date): ZonedParts {
  const parts = lagosPartsFormatter.formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: read("year"), month: read("month"), day: read("day"), hour: read("hour"), minute: read("minute"), second: read("second") };
}

/** Resolve the date-only relationship start at midnight in Lagos without assuming a UTC offset. */
function relationshipStartInstant(startDate: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return null;
  const [year, month, day] = startDate.split("-").map(Number);
  const targetAsUtc = Date.UTC(year, month - 1, day);
  const dateCheck = new Date(targetAsUtc);
  if (dateCheck.getUTCFullYear() !== year || dateCheck.getUTCMonth() !== month - 1 || dateCheck.getUTCDate() !== day) return null;

  let timestamp = targetAsUtc;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = getLagosParts(new Date(timestamp));
    const representedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const adjustment = targetAsUtc - representedAsUtc;
    timestamp += adjustment;
    if (adjustment === 0) break;
  }
  return new Date(timestamp);
}

function duration(startDate: string, now: Date | null) {
  const empty = { years: 0, months: 0, days: 0, total: 0, hours: 0, minutes: 0, seconds: 0 };
  if (!now) return empty;

  const start = relationshipStartInstant(startDate);
  if (!start || start.getTime() > now.getTime()) return empty;

  const [startYear, startMonth, startDay] = startDate.split("-").map(Number);
  const current = getLagosParts(now);
  let years = current.year - startYear;
  let months = current.month - startMonth;
  let days = current.day - startDay;
  if (days < 0) {
    months -= 1;
    days += new Date(Date.UTC(current.year, current.month - 1, 0)).getUTCDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalSeconds = Math.floor((now.getTime() - start.getTime()) / 1000);
  const total = Math.floor(totalSeconds / 86400);
  const secondsWithinDay = totalSeconds % 86400;
  return {
    years,
    months,
    days,
    total,
    hours: Math.floor(secondsWithinDay / 3600),
    minutes: Math.floor((secondsWithinDay % 3600) / 60),
    seconds: secondsWithinDay % 60,
  };
}

function nextAnniversary(startDate: string, now: Date | null) {
  if (!now) return null;
  const [startYear, month, day] = startDate.split("-").map(Number);
  if (!startYear || !month || !day) return null;

  const today = getLagosParts(now);
  let year = today.year;
  const buildDate = (targetYear: number) => `${targetYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  let anniversary = relationshipStartInstant(buildDate(year));
  if (!anniversary) return null;

  const anniversaryParts = getLagosParts(anniversary);
  const anniversaryDay = Date.UTC(anniversaryParts.year, anniversaryParts.month - 1, anniversaryParts.day);
  const todayDay = Date.UTC(today.year, today.month - 1, today.day);
  if (anniversaryDay < todayDay) {
    year += 1;
    anniversary = relationshipStartInstant(buildDate(year));
  }
  if (!anniversary) return null;

  return {
    dateTime: anniversary.toISOString(),
    label: new Intl.DateTimeFormat("en-NG", { timeZone: RELATIONSHIP_TIME_ZONE, day: "numeric", month: "short", year: "numeric" }).format(anniversary),
  };
}

export default function PrivateSpace({ relationship }: { relationship: Relationship }) {
  const shouldReduceMotion = useReducedMotion();
  const [active, setActive] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<number | null>(null);
  const [showMoreMobile, setShowMoreMobile] = useState(false);
  const [messages, setMessages] = useState(["I made this little world just for you ❤️", "Every day with you is my favorite."]);
  const [draft, setDraft] = useState("");
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const updateTime = () => setNow(new Date());
    updateTime();
    const timer = window.setInterval(updateTime, 1_000);
    document.addEventListener("visibilitychange", updateTime);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateTime);
    };
  }, []);
  const elapsed = duration(relationship.startDate, now);
  const liveClock = [elapsed.hours, elapsed.minutes, elapsed.seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  const durationLabel = [
    elapsed.years ? `${elapsed.years} ${elapsed.years === 1 ? "year" : "years"}` : "",
    elapsed.months ? `${elapsed.months} ${elapsed.months === 1 ? "month" : "months"}` : "",
    `${elapsed.days} ${elapsed.days === 1 ? "day" : "days"}`,
  ].filter(Boolean).join(" · ");
  const startDateLabel = new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" })
    .format(new Date(`${relationship.startDate}T12:00:00`));
  const nextAnniversaryDate = nextAnniversary(relationship.startDate, now);

  function sendMessage() { if (!draft.trim()) return; setMessages((items) => [...items, draft.trim()]); setDraft(""); }
  async function logout() { await fetch("/api/logout", { method: "POST" }); window.location.reload(); }

  return (
    <MotionConfig reducedMotion="user">
    <main className="space-shell dashboard-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" /><div className="dashboard-noise" />
      <section className="dashboard-phone">
        {active && <div className="status-bar"><span>9:41</span><span className="signal">▮▮▮ ᯤ ▰</span></div>}
        <AnimatePresence mode="sync">
          {active ? (
            <section className="feature-view" key={active}>
              <header className="feature-header"><button className="round-button" onClick={() => setActive(null)} aria-label="Back"><ArrowLeft size={19} /></button><h2>{sections.find((item) => item.id === active)?.title}</h2><button className="round-button" onClick={() => setActive(null)} aria-label="Close"><X size={18} /></button></header>
              {active === "memories" && <Memories selected={selectedPhoto} setSelected={setSelectedPhoto} />}
              {active === "notes" && <Notes relationship={relationship} />}
              {active === "journey" && <Journey relationship={relationship} elapsed={elapsed} />}
              {active === "surprises" && <Surprises revealed={revealed} setRevealed={setRevealed} />}
              {active === "chat" && <Chat messages={messages} draft={draft} setDraft={setDraft} sendMessage={sendMessage} />}
              {active === "more" && <More relationship={relationship} elapsed={elapsed} logout={logout} />}
            </section>
          ) : (
            <div className="home-page" key="dashboard">
              <header className="mobile-brandbar">
                <div className="mobile-brand-lockup"><Heart size={30} fill="currentColor" strokeWidth={1.4} /><span>Our Space</span></div>
                <button className="mobile-settings-button" onClick={() => setActive("more")} aria-label="Open settings"><Settings size={20} /></button>
              </header>
              <header className="profile-header">
                <div className="avatar">
                  {relationship.profileImage ? <img src={relationship.profileImage} alt="" /> : <span>{relationship.girlfriendName.slice(0, 1)}</span>}
                </div>
                <div className="profile-copy">
                  <p className="profile-kicker">OUR SPACE <span>·</span> JUST US</p>
                  <h2>{relationship.greeting}</h2>
                  <div className="relationship-counter" aria-label={now ? `${elapsed.total.toLocaleString("en-US")} days together` : "Relationship duration is loading"}>
                    <div className="counter-total"><strong>{now ? elapsed.total.toLocaleString("en-US") : "—"}</strong><span>DAYS TOGETHER</span></div>
                    <div className="counter-meta">
                      <p className="profile-duration"><span className="duration-mark" />{now ? `${durationLabel} together` : "Calculating together"} <span className="infinity">∞</span></p>
                      <time className="counter-clock" aria-label="Elapsed hours, minutes and seconds">{now ? liveClock : "--:--:--"}</time>
                    </div>
                  </div>
                  <time className="profile-since" dateTime={relationship.startDate}>Since {startDateLabel}</time>
                </div>
                <div className="mobile-anniversary" aria-label="Relationship dates">
                  <div className="mobile-anniversary-item">
                    <CalendarHeart size={17} aria-hidden="true" />
                    <span><small>Since</small><time dateTime={relationship.startDate}>{startDateLabel}</time></span>
                  </div>
                  <div className="mobile-anniversary-item">
                    <Clock size={17} aria-hidden="true" />
                    <span><small>Next anniversary</small><time dateTime={nextAnniversaryDate?.dateTime}>{nextAnniversaryDate?.label ?? "—"}</time></span>
                  </div>
                </div>
                <button className="settings-button" onClick={() => setActive("more")} aria-label="Open settings"><Settings size={19} /><span>Settings</span></button>
              </header>
              <div className="home-layout">
                <section className="welcome-panel" aria-labelledby="welcome-title">
                  <div className="hero-art" aria-hidden="true">
                    <div className="hero-orbit orbit-a" /><div className="hero-orbit orbit-b" />
                    <motion.div className="crystal-heart heart-dashboard" animate={shouldReduceMotion ? { scale: 1, y: 0 } : { scale: [1, 1.065, 1, 1.045, 1, 1], y: [0, -3, 0, -2, 0, 0] }} transition={shouldReduceMotion ? { duration: 0 } : { duration: 2.8, times: [0, 0.08, 0.2, 0.32, 0.44, 1], repeat: Infinity, ease: "easeInOut" }}><Heart fill="currentColor" strokeWidth={1} /><HeartParticles /></motion.div>
                    <span className="hero-glint" />
                  </div>
                  <p className="welcome-eyebrow">A LITTLE WORLD, MADE FOR TWO</p>
                  <h1 className="welcome-title" id="welcome-title">You &amp; Me... <em>Forever</em><Heart size={20} fill="currentColor" aria-hidden="true" /></h1>
                  <p className="welcome-copy">{relationship.anniversaryMessage}</p>
                </section>

                <section className="explore-section" aria-labelledby="explore-title">
                  <div className="explore-heading"><p><span className="desktop-explore-label">OUR SHARED CHAPTERS</span><span className="mobile-explore-label">OUR SACRED CORNER</span></p><h2 id="explore-title">Our world, together</h2></div>
                  <nav className={`nav-grid${showMoreMobile ? " is-expanded" : ""}`} aria-label="Explore Our Space">
                    {sections.map((item, index) => { const Icon = item.icon; return (
                      <motion.button key={item.id} className="nav-card" onClick={() => setActive(item.id)} initial={false} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}>
                        <span className="nav-icon"><Icon size={20} strokeWidth={1.7} /></span>
                        <span className="nav-copy"><small className="nav-index">{String(index + 1).padStart(2, "0")}</small><strong>{item.title}</strong><small className="nav-description">{item.description}</small></span>
                        <ArrowUpRight className="nav-arrow" size={15} aria-hidden="true" />
                      </motion.button>
                    ); })}
                  </nav>
                  <motion.button className="mobile-explore-cta" type="button" aria-expanded={showMoreMobile} onClick={() => setShowMoreMobile((current) => !current)} whileTap={{ scale: 0.985 }}>
                    <span className="mobile-cta-icon"><Heart size={22} fill="currentColor" /></span>
                    <span className="mobile-cta-copy"><strong>{showMoreMobile ? "Our little world" : "Still in love?"}</strong><small>{showMoreMobile ? "The rest is right here." : "Let’s keep making beautiful memories together."}</small></span>
                    <span className="mobile-cta-action">{showMoreMobile ? "Show less" : "Explore More"}<ArrowRight size={15} /></span>
                  </motion.button>
                </section>
              </div>
              <AcrossTime now={now} />
              <footer className="love-footer">
                <span className="love-rule" />
                <div><p>I love you</p><span>Today. Tomorrow. Always.</span></div>
                <Heart size={16} fill="currentColor" aria-hidden="true" />
              </footer>
            </div>
          )}
        </AnimatePresence>
        {active && <div className="home-indicator" />}
      </section>
      <nav className="mobile-tabbar" aria-label="Mobile navigation">
        <button className={`mobile-tab${active === null ? " is-active" : ""}`} aria-current={active === null ? "page" : undefined} onClick={() => setActive(null)}><Heart size={19} fill={active === null ? "currentColor" : "none"} /><span>Home</span></button>
        <button className={`mobile-tab${active === "memories" ? " is-active" : ""}`} aria-current={active === "memories" ? "page" : undefined} onClick={() => setActive("memories")}><Images size={19} /><span>Gallery</span></button>
        <button className={`mobile-tab${active === "journey" ? " is-active" : ""}`} aria-current={active === "journey" ? "page" : undefined} onClick={() => setActive("journey")}><CalendarHeart size={19} /><span>Our Space</span></button>
        <button className={`mobile-tab${active === "more" ? " is-active" : ""}`} aria-current={active === "more" ? "page" : undefined} onClick={() => setActive("more")}><Settings size={19} /><span>Profile</span></button>
      </nav>
    </main>
    </MotionConfig>
  );
}

function Memories({ selected, setSelected }: { selected: number | null; setSelected: (value: number | null) => void }) {
  const placeholders = ["Memory 01", "Memory 02", "Memory 03", "Memory 04", "Memory 05", "Memory 06"];
  return <><label className="upload-button"><ImagePlus size={18} /> Add photos<input type="file" accept="image/*" multiple hidden /></label><div className="memory-grid">{placeholders.map((label, index) => <motion.button key={label} className="memory-card" onClick={() => setSelected(index)} whileTap={{ scale: 0.96 }}><div className="memory-art"><Heart size={26} fill="currentColor" /></div><span>{label}</span></motion.button>)}</div>{selected !== null && <motion.div className="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setSelected(null)}><button aria-label="Close photo"><X /></button><div className="lightbox-heart"><Heart fill="currentColor" /><p>{placeholders[selected]}</p></div></motion.div>}</>;
}

function Notes({ relationship }: { relationship: Relationship }) {
  return <div className="notes-list">{relationship.notes.map((note, index) => <motion.article className="letter-card glass" key={note.title} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.08 }}><div className="letter-top"><Heart size={17} fill="currentColor" /><time>{note.date}</time></div><h3>{note.title}</h3><p>{note.body}</p></motion.article>)}</div>;
}

function Journey({ relationship, elapsed }: { relationship: Relationship; elapsed: ReturnType<typeof duration> }) {
  return <><div className="counter-card glass"><div><strong>{elapsed.years}</strong><span>Years</span></div><div><strong>{elapsed.months}</strong><span>Months</span></div><div><strong>{elapsed.days}</strong><span>Days</span></div><div><strong>{elapsed.total}</strong><span>Total days</span></div></div><div className="timeline">{relationship.milestones.map((item, index) => <motion.article key={item.title} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.08 }}><span className="timeline-dot"><Heart size={11} fill="currentColor" /></span><time>{item.date}</time><h3>{item.title}</h3><p>{item.detail}</p></motion.article>)}</div></>;
}

function Surprises({ revealed, setRevealed }: { revealed: boolean; setRevealed: (value: boolean) => void }) {
  return <><motion.button className="surprise-card glass" onClick={() => setRevealed(!revealed)} whileTap={{ scale: 0.98 }}><Sparkles size={25} /><h3>{revealed ? "Our fourth year is only the beginning ✨" : "Tap for your anniversary surprise"}</h3><p>{revealed ? "I choose you, today and every day after this. I love you more than my words could ever hold. 💗" : "There is something special hidden here…"}</p></motion.button><div className="secret-row"><div className="secret-card glass"><LockKeyhole /><span>Another secret</span></div><div className="secret-card glass"><Gift /><span>Little reminder</span></div></div></>;
}

function Chat({ messages, draft, setDraft, sendMessage }: { messages: string[]; draft: string; setDraft: (value: string) => void; sendMessage: () => void }) {
  return <div className="chat-view"><div className="chat-status"><span /> Private with {messages.length ? "us" : "love"}</div><div className="messages">{messages.map((message, index) => <motion.div key={`${message}-${index}`} className={index === 0 ? "bubble theirs" : "bubble mine"} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>{message}</motion.div>)}</div><div className="chat-compose"><input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") sendMessage(); }} placeholder="Write something sweet..." /><button onClick={sendMessage} aria-label="Send"><Send size={17} /></button></div></div>;
}

function More({ relationship, elapsed, logout }: { relationship: Relationship; elapsed: ReturnType<typeof duration>; logout: () => void }) {
  return <div className="more-view">
    <article className="glass">
      <header className="more-header">
        <h2>Settings &amp; Info</h2>
        <button className="round-button" onClick={logout} aria-label="Close session">
          <X size={18} />
        </button>
      </header>
      <div className="section appearance-section">
        <h3>Appearance</h3>
        <p className="appearance-description">A little light, a little night, or follow your device.</p>
        <ThemeControl />
      </div>
      <div className="section">
        <h3>Profile</h3>
        <div className="profile-info">
          <div className="avatar large"><span>{relationship.girlfriendName.slice(0, 1)}</span></div>
          <div>
            <strong>{relationship.girlfriendName}</strong>
            <p>{relationship.yourName}</p>
          </div>
        </div>
      </div>
      <div className="section">
        <h3>About This Space</h3>
        <p className="text-sm text-muted">Your private space to celebrate love.</p>
        <p className="text-sm text-muted">Version 0.0.7</p>
      </div>
      <div className="section">
        <h3>Anniversary</h3>
        <p>{relationship.startDate}</p>
        <p className="text-sm text-muted">{elapsed.years} years, {elapsed.months} months, {elapsed.days} days</p>
      </div>
      <div className="section">
        <h3>Future Dreams</h3>
        <ul className="dream-list">{relationship.futureDreams.map((dream, index) => <li key={index} className="dream-item"><Heart size={12} fill="currentColor" /><span>{dream}</span></li>)}</ul>
      </div>
    </article>
  </div>;
}

function ThemeControl() {
  const { theme, setTheme, ready } = useTheme();
  const options: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
    { value: "light", label: "Light", Icon: Sun },
    { value: "dark", label: "Dark", Icon: Moon },
    { value: "system", label: "System", Icon: Monitor },
  ];

  return (
    <div className="theme-control" role="radiogroup" aria-label="Appearance theme">
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          className="theme-option"
          type="button"
          role="radio"
          aria-checked={theme === value}
          aria-label={`${label} appearance`}
          disabled={!ready}
          onClick={() => setTheme(value)}
        >
          <Icon size={15} strokeWidth={1.8} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
