
"use client";

import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "framer-motion";
import { CalendarHeart, Heart, Images, MessageCircleHeart, Settings, Sparkles, Star, Gift, X, ArrowLeft, ArrowRight, LockKeyhole, ArrowUpRight, Sun, Moon, Monitor, Clock, LogOut, Camera, Delete, Check } from "lucide-react";
import { type ChangeEvent, type KeyboardEvent as ReactKeyboardEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import AcrossTime from "./across-time";
import { useTheme, type ThemePreference } from "./theme-provider";
import HeartParticles from "./heart-particles";
import FloatingHearts from "./floating-hearts";
import { useBackgroundMusic } from "./background-music";
import SurpriseLetter from "./surprise-letter";
import OurJourney, { type JourneyChapter } from "./our-journey";
import MemoriesGallery from "./memories-gallery";
import IdleLogout from "./idle-logout";
import TeddySurprise from "./teddy-surprise";
import ChatView from "./chat-view";
import LittleReminder from "./little-reminder";
import { avatarUrl } from "@/lib/cloudinary";
import "./stage6-public.css";

type Relationship = {
  readonly girlfriendName: string; readonly yourName: string; readonly startDate: string; readonly greeting: string; readonly anniversaryMessage: string; readonly profileImage: string;
  readonly journey: readonly JourneyChapter[];
  readonly futureDreams: readonly string[];
};

/** The welcome words that were always at the top of the chat. The real conversation loads after them. */
const CHAT_INTRO = ["I made this little world just for you ❤️", "Every day with you is my favorite."] as const;

const PHOTO_KEY = "our-space-profile-photo";
const PHOTO_SIZE = 320;

/** Center-crops a picked photo to a square and shrinks it so it is small enough to store on the device. */
function prepareProfilePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("not-image"));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const canvas = document.createElement("canvas");
        canvas.width = PHOTO_SIZE; canvas.height = PHOTO_SIZE;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no-canvas");
        ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
        resolve(canvas.toDataURL("image/jpeg", 0.86));
      } catch (error) { reject(error); } finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("load-failed")); };
    img.src = url;
  });
}

const sections = [
  { id: "memories", title: "Our Memories", description: "The moments we keep", icon: Images },
  { id: "notes", title: "Love Notes", description: "Words from my heart", icon: Heart },
  { id: "journey", title: "Our Journey", description: "Every step of us", icon: CalendarHeart },
  { id: "surprises", title: "Surprises", description: "Little things for you", icon: Gift },
  { id: "chat", title: "Chat", description: "Just between us", icon: MessageCircleHeart },
  { id: "more", title: "More", description: "The rest of our world", icon: Star },
];

/** Used only if the phone's own time zone cannot be read. */
const FALLBACK_TIME_ZONE = "Africa/Lagos";
const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(zone: string) {
  let formatter = partsFormatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US-u-nu-latn", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    partsFormatters.set(zone, formatter);
  }
  return formatter;
}

/** The time zone of whoever is holding the phone (Melbourne for her, Lagos for you). */
function readDeviceTimeZone() {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone) { partsFormatter(zone); return zone; }
  } catch { /* unknown zone: use the fallback */ }
  return FALLBACK_TIME_ZONE;
}

type ZonedParts = { year: number; month: number; day: number; hour: number; minute: number; second: number };

function getZonedParts(date: Date, zone: string): ZonedParts {
  const parts = partsFormatter(zone).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: read("year"), month: read("month"), day: read("day"), hour: read("hour"), minute: read("minute"), second: read("second") };
}

/** Resolve the date-only relationship start at midnight in the given time zone without assuming a UTC offset. */
function relationshipStartInstant(startDate: string, zone: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return null;
  const [year, month, day] = startDate.split("-").map(Number);
  const targetAsUtc = Date.UTC(year, month - 1, day);
  const dateCheck = new Date(targetAsUtc);
  if (dateCheck.getUTCFullYear() !== year || dateCheck.getUTCMonth() !== month - 1 || dateCheck.getUTCDate() !== day) return null;

  let timestamp = targetAsUtc;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = getZonedParts(new Date(timestamp), zone);
    const representedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const adjustment = targetAsUtc - representedAsUtc;
    timestamp += adjustment;
    if (adjustment === 0) break;
  }
  return new Date(timestamp);
}

function duration(startDate: string, now: Date | null, zone: string) {
  const empty = { years: 0, months: 0, days: 0, total: 0, hours: 0, minutes: 0, seconds: 0 };
  if (!now) return empty;

  const start = relationshipStartInstant(startDate, zone);
  if (!start || start.getTime() > now.getTime()) return empty;

  const [startYear, startMonth, startDay] = startDate.split("-").map(Number);
  const current = getZonedParts(now, zone);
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

function nextAnniversary(startDate: string, now: Date | null, zone: string) {
  if (!now) return null;
  const [startYear, month, day] = startDate.split("-").map(Number);
  if (!startYear || !month || !day) return null;

  const today = getZonedParts(now, zone);
  let year = today.year;
  const buildDate = (targetYear: number) => `${targetYear}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  let anniversary = relationshipStartInstant(buildDate(year), zone);
  if (!anniversary) return null;

  const anniversaryParts = getZonedParts(anniversary, zone);
  const anniversaryDay = Date.UTC(anniversaryParts.year, anniversaryParts.month - 1, anniversaryParts.day);
  const todayDay = Date.UTC(today.year, today.month - 1, today.day);
  if (anniversaryDay < todayDay) {
    year += 1;
    anniversary = relationshipStartInstant(buildDate(year), zone);
  }
  if (!anniversary) return null;

  return {
    dateTime: anniversary.toISOString(),
    label: new Intl.DateTimeFormat("en-GB", { timeZone: zone, day: "numeric", month: "short", year: "numeric" }).format(anniversary),
  };
}

export default function PrivateSpace({ relationship, privateAuthenticated: initialPrivateAuthenticated }: { relationship: Relationship; privateAuthenticated: boolean }) {
  const router = useRouter();
  const { theme } = useTheme();
  const [systemPrefersLight, setSystemPrefersLight] = useState(false);
  useEffect(() => {
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const update = () => setSystemPrefersLight(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, [theme]);
  const isPrivateLight = theme === "light" || (theme === "system" && systemPrefersLight);
  const privateColors = isPrivateLight ? {
    text: "#4b1835", muted: "#80566d", soft: "#a66d88",
    panel: "linear-gradient(155deg, rgba(255,255,255,.98), rgba(255,239,247,.96))",
    panelBorder: "rgba(226,137,178,.34)",
    tile: "linear-gradient(145deg, #fffafd, #ffeaf3)",
    tileBorder: "rgba(226,137,178,.38)",
    tileShadow: "0 8px 22px rgba(190,91,139,.13), inset 0 1px 0 rgba(255,255,255,.95)",
    dotEmpty: "rgba(181,105,145,.10)",
    deleteBg: "rgba(228,143,180,.13)",
    confirmText: "#ffffff",
    confirmBg: "linear-gradient(145deg, #f58ab7, #dc4f91)",
    glow: "0 10px 24px rgba(220,79,145,.25)",
  } : {
    text: "#fff0f6", muted: "rgba(255,235,244,.68)", soft: "#f28db3",
    panel: "linear-gradient(155deg, rgba(39,17,31,.97), rgba(22,12,19,.98))",
    panelBorder: "rgba(255,142,184,.20)",
    tile: "linear-gradient(145deg, rgba(255,255,255,.105), rgba(255,142,184,.075))",
    tileBorder: "rgba(255,142,184,.25)",
    tileShadow: "0 8px 20px rgba(0,0,0,.16), inset 0 1px 0 rgba(255,255,255,.045)",
    dotEmpty: "rgba(255,255,255,.09)",
    deleteBg: "rgba(255,142,184,.13)",
    confirmText: "#321625",
    confirmBg: "linear-gradient(145deg,#ffc1d8,#f47ba9)",
    glow: "0 10px 26px rgba(244,123,169,.22)",
  };
  const [privateAuthenticated, setPrivateAuthenticated] = useState(initialPrivateAuthenticated);
  const [privatePin, setPrivatePin] = useState("");
  const [privateError, setPrivateError] = useState("");
  const [privateLoading, setPrivateLoading] = useState(false);
  useEffect(() => {
    const check = async () => {
      try { const response = await fetch("/api/private/status", { cache: "no-store" }); if (!response.ok) { setPrivateAuthenticated(false); setActive((current) => current === "chat" || current === "notes" ? "private-lock" : current); } } catch { /* API availability should not change local UI state. */ }
    };
    const timer = window.setInterval(() => { void check(); }, 30_000);
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  const [requestedPrivateSection, setRequestedPrivateSection] = useState("chat");
  const shouldReduceMotion = useReducedMotion();
  const [active, setActive] = useState<string | null>(null);
  const [pendingLetterReply, setPendingLetterReply] = useState<{
    id: string;
    title: string;
  } | null>(null);

  function openSection(id: string) {
    if ((id === "chat" || id === "notes") && !privateAuthenticated) { setRequestedPrivateSection(id); setPrivatePin(""); setPrivateError(""); setActive("private-lock"); return; }
    setActive(id);
  }

  async function unlockPrivate() {
    if (privateLoading || privatePin.length !== 4) return;
    setPrivateLoading(true); setPrivateError("");
    try {
      const response = await fetch("/api/private/unlock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin: privatePin }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to unlock private space.");
      setPrivateAuthenticated(true); setActive(requestedPrivateSection); router.refresh();
    } catch (error) { setPrivateError(error instanceof Error ? error.message : "Please try again."); setPrivatePin(""); }
    finally { setPrivateLoading(false); }
  }

  function addPrivateDigit(digit: string) {
    if (privateLoading || privatePin.length >= 4) return;
    setPrivateError("");
    setPrivatePin((current) => current.length < 4 ? current + digit : current);
  }

  function removePrivateDigit() {
    if (privateLoading) return;
    setPrivateError("");
    setPrivatePin((current) => current.slice(0, -1));
  }

  function handlePrivateKeypadKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (/^\d$/.test(event.key)) { event.preventDefault(); addPrivateDigit(event.key); }
    else if (event.key === "Backspace" || event.key === "Delete") { event.preventDefault(); removePrivateDigit(); }
    else if (event.key === "Enter") { event.preventDefault(); void unlockPrivate(); }
  }

  const [showMoreMobile, setShowMoreMobile] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [zone, setZone] = useState(FALLBACK_TIME_ZONE);
  const { start: startMusic } = useBackgroundMusic();
  useEffect(() => { startMusic(); }, [startMusic]);
  const [photo, setPhoto] = useState<string | null>(null);
  useEffect(() => {
    try { const saved = window.localStorage.getItem(PHOTO_KEY); if (saved) setPhoto(saved); } catch { /* storage unavailable */ }
  }, []);

  function savePhoto(next: string | null) {
    setPhoto(next);
    try {
      if (next) window.localStorage.setItem(PHOTO_KEY, next); else window.localStorage.removeItem(PHOTO_KEY);
    } catch { /* storage unavailable */ }
  }

  const avatarSrc = photo || avatarUrl(relationship.profileImage) || "";
  useEffect(() => {
    const updateTime = () => setNow(new Date());
    setZone(readDeviceTimeZone());
    updateTime();
    const timer = window.setInterval(updateTime, 1_000);
    document.addEventListener("visibilitychange", updateTime);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateTime);
    };
  }, []);

  const elapsed = duration(relationship.startDate, now, zone);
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
  const nextAnniversaryDate = nextAnniversary(relationship.startDate, now, zone);

  async function logout() { await fetch("/api/logout", { method: "POST" }); window.location.reload(); }

  return (
    <MotionConfig reducedMotion="user">
    <IdleLogout />
    <main className={`space-shell dashboard-shell${active === "chat" ? " chat-open" : ""}`}>
      <div className="ambient ambient-one" /><div className="ambient ambient-two" /><div className="dashboard-noise" />
      <FloatingHearts variant="page" />
      <section className="dashboard-phone">
        <AnimatePresence mode="sync">
          {active ? (
            <section className="feature-view" key={active}>
              <header className="feature-header"><button className="round-button" onClick={() => setActive(null)} aria-label="Back"><ArrowLeft size={19} /></button><h2>{sections.find((item) => item.id === active)?.title}</h2><button className="round-button" onClick={() => setActive(null)} aria-label="Close"><X size={18} /></button></header>
              {active === "private-lock" && (
                <div
                  className={`private-unlock-panel${isPrivateLight ? " private-unlock-light" : " private-unlock-dark"}`}
                  style={{
                    minHeight: "65vh", display: "grid", alignContent: "center",
                    textAlign: "center", padding: "28px 22px 32px", color: privateColors.text,
                    background: privateColors.panel, border: `1px solid ${privateColors.panelBorder}`,
                    borderRadius: 28, margin: "12px 12px 20px",
                    boxShadow: isPrivateLight ? "0 18px 45px rgba(194,105,151,.12)" : "0 18px 45px rgba(0,0,0,.20)",
                    position: "relative", overflow: "hidden",
                  }}
                >
                  <div aria-hidden="true" style={{ position: "absolute", width: 190, height: 190, borderRadius: "50%", top: -120, right: -75, background: "rgba(245,130,177,.12)", filter: "blur(2px)" }} />
                  <div style={{ width: 68, height: 68, borderRadius: 23, margin: "0 auto 17px", display: "grid", placeItems: "center", color: "#e96b9f", background: isPrivateLight ? "linear-gradient(145deg,#ffe4ef,#fff8fb)" : "rgba(255,142,184,.13)", border: "1px solid rgba(255,142,184,.32)", boxShadow: isPrivateLight ? "0 8px 24px rgba(220,79,145,.16)" : "0 0 25px rgba(255,142,184,.08)" }}>
                    <LockKeyhole size={29} />
                  </div>
                  <p style={{ letterSpacing: ".2em", fontSize: 10, fontWeight: 750, color: privateColors.soft, margin: "0 0 12px" }}>A LITTLE SPACE, JUST FOR US</p>
                  <h2 style={{ margin: "0 0 9px", fontSize: "clamp(23px, 5vw, 28px)", lineHeight: 1.2, letterSpacing: "-.035em", color: privateColors.text }}>Our private corner</h2>
                  <p style={{ color: privateColors.muted, maxWidth: 290, margin: "0 auto 23px", lineHeight: 1.55, fontSize: 14 }}>
                    Enter our 4-digit PIN to open our conversations and love notes.
                  </p>
                  <div tabIndex={0} onKeyDown={handlePrivateKeypadKey} aria-label="Private PIN keypad" style={{ width: "min(100%, 310px)", margin: "0 auto", outline: "none", position: "relative" }}>
                    <div aria-label={`${privatePin.length} of 4 digits entered`} style={{ display: "flex", justifyContent: "center", gap: 13, margin: "0 auto 23px" }}>
                      {Array.from({ length: 4 }, (_, index) => (
                        <span key={index} style={{
                          width: 14, height: 14, flex: "0 0 14px", borderRadius: 99,
                          background: index < privatePin.length ? "#ed76a8" : privateColors.dotEmpty,
                          border: `1.5px solid ${index < privatePin.length ? "#ed76a8" : "rgba(218,125,165,.55)"}`,
                          boxShadow: index < privatePin.length ? "0 0 12px rgba(237,118,168,.38)" : "none",
                          transition: "all .18s ease",
                        }} />
                      ))}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
                      {["1","2","3","4","5","6","7","8","9","delete","0","confirm"].map((key) => {
                        const isDelete = key === "delete";
                        const isConfirm = key === "confirm";
                        const disabled = privateLoading || (isConfirm && privatePin.length !== 4) || (!isDelete && !isConfirm && privatePin.length >= 4);
                        return (
                          <button key={key} type="button" disabled={disabled}
                            onClick={() => isDelete ? removePrivateDigit() : isConfirm ? void unlockPrivate() : addPrivateDigit(key)}
                            aria-label={isDelete ? "Delete last digit" : isConfirm ? "Unlock private space" : `Enter ${key}`}
                            style={{
                              minHeight: 59, borderRadius: 17,
                              border: `1px solid ${isConfirm ? "rgba(224,91,147,.30)" : privateColors.tileBorder}`,
                              color: isConfirm ? privateColors.confirmText : privateColors.text,
                              background: isConfirm ? privateColors.confirmBg : isDelete ? privateColors.deleteBg : privateColors.tile,
                              boxShadow: isConfirm ? privateColors.glow : privateColors.tileShadow,
                              fontSize: 21, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer",
                              opacity: disabled ? .48 : 1, display: "grid", placeItems: "center",
                              transition: "transform .15s ease, box-shadow .15s ease, opacity .15s ease",
                              WebkitTapHighlightColor: "transparent",
                            }}>
                            {isDelete ? <Delete size={20} /> : isConfirm ? (privateLoading ? "…" : <Check size={23} strokeWidth={2.8} />) : key}
                          </button>
                        );
                      })}
                    </div>
                    <p style={{ minHeight: 18, margin: "16px 0 0", fontSize: 11, letterSpacing: ".02em", color: privateColors.soft }}>
                      {privateLoading ? "Opening your private corner…" : "A little space that belongs to us"}
                    </p>
                  </div>
                  {privateError && <p role="alert" style={{ color: isPrivateLight ? "#c52d68" : "#ff9ebd", margin: "13px 0 0", fontSize: 13 }}>{privateError}</p>}
                </div>
              )}
              {active === "memories" && <MemoriesGallery />}
              {active === "notes" && (
                <Notes
                  relationship={relationship}
                  onReplyToLetter={(letter) => {
                    setPendingLetterReply({ id: letter.id, title: letter.title });
                    setActive("chat");
                  }}
                />
              )}
              {active === "journey" && <Journey relationship={relationship} elapsed={elapsed} now={now} anniversary={nextAnniversaryDate} startLabel={startDateLabel} />}
              {active === "surprises" && <Surprises />}
              {active === "chat" && (
                <ChatView
                  intro={CHAT_INTRO}
                  partnerName={relationship.yourName}
                  replyToLetter={pendingLetterReply}
                  onClearLetterReply={() => setPendingLetterReply(null)}
                />
              )}
              {active === "more" && <More relationship={relationship} elapsed={elapsed} logout={logout} avatarSrc={avatarSrc} hasCustomPhoto={Boolean(photo)} onPhotoChange={savePhoto} />}
            </section>
          ) : (
            <div className="home-page" key="dashboard">
              <header className="mobile-brandbar">
                <div className="mobile-brand-lockup"><Heart size={30} fill="currentColor" strokeWidth={1.4} /><span>Our Space</span></div>
                <button className="mobile-settings-button" onClick={() => setActive("more")} aria-label="Open settings"><Settings size={20} /></button>
              </header>
              <header className="profile-header">
                <div className="avatar">
                  {avatarSrc ? <img src={avatarSrc} alt="" /> : <span>{relationship.girlfriendName.slice(0, 1)}</span>}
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
                      <motion.button key={item.id} className="nav-card" onClick={() => openSection(item.id)} initial={false} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}>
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

type RemoteLetter = {
  id: string;
  title: string;
  body: string;
  publish_at: string | null;
  opened_at: string | null;
  is_hearted?: boolean;
};

type RemoteSurprise = {
  id: string;
  body: string;
  publish_at: string | null;
  viewed_at: string | null;
};

function Notes({
  relationship,
  onReplyToLetter,
}: {
  relationship: Relationship;
  onReplyToLetter: (letter: RemoteLetter) => void;
}) {
  const [letters, setLetters] = useState<RemoteLetter[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [savingLetterId, setSavingLetterId] = useState<string | null>(null);
  const [reactionError, setReactionError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;

    const load = async () => {
      try {
        const response = await fetch("/api/private/letters", {
          cache: "no-store",
        });

        if (!response.ok) return;

        const data = await response.json();

        if (alive) {
          setLetters((current) => {
            const incoming: RemoteLetter[] = data.letters ?? [];

            return incoming.map((letter) => {
              const existing = current.find((item) => item.id === letter.id);

              // Keep the local state while a reaction is being saved.
              if (letter.id === savingLetterId && existing) {
                return {
                  ...letter,
                  is_hearted: existing.is_hearted,
                };
              }

              return letter;
            });
          });
        }
      } catch {
        // Keep the page usable if the network is unavailable.
      }
    };

    void load();

    const timer = window.setInterval(() => void load(), 30_000);

    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [savingLetterId]);

  async function openLetter(letter: RemoteLetter) {
    setOpenId((current) => current === letter.id ? null : letter.id);

    if (openId === letter.id) return;

    try {
      const response = await fetch("/api/private/letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: letter.id }),
      });

      if (response.ok) {
        setLetters((current) =>
          current.map((item) =>
            item.id === letter.id
              ? {
                  ...item,
                  opened_at: item.opened_at || new Date().toISOString(),
                }
              : item
          )
        );
      }
    } catch {
      // The letter remains readable; the server can record the next attempt.
    }
  }

  async function toggleHeart(letter: RemoteLetter) {
    if (savingLetterId) return;

    const nextState = !Boolean(letter.is_hearted);

    setSavingLetterId(letter.id);
    setReactionError(null);

    try {
      const response = await fetch("/api/private/letter-reaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: letter.id,
          is_hearted: nextState,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Your reaction could not be saved. Please try again."
        );
      }

      setLetters((current) =>
        current.map((item) =>
          item.id === letter.id
            ? { ...item, is_hearted: nextState }
            : item
        )
      );
    } catch (error) {
      setReactionError(
        error instanceof Error
          ? error.message
          : "Your reaction could not be saved. Please try again."
      );
    } finally {
      setSavingLetterId(null);
    }
  }

  return (
    <div className="space-live-content">
      {letters.length > 0 && (
        <section className="space-live-section">
          <header>
            <span>NEW WORDS FROM ME</span>
            <h3>Letters written just for you</h3>
            <p>Little letters I have added to our space.</p>
          </header>

          {letters.map((letter) => (
            <article
              className={`space-live-card${openId === letter.id ? " is-open" : ""}`}
              key={letter.id}
            >
              <button
                type="button"
                className="space-live-card-head"
                aria-expanded={openId === letter.id}
                onClick={() => void openLetter(letter)}
              >
                <span className="space-live-heart">
                  <Heart size={19} fill="currentColor" />
                </span>

                <span>
                  <small>
                    {letter.publish_at
                      ? new Intl.DateTimeFormat(undefined, {
                          dateStyle: "medium",
                        }).format(new Date(letter.publish_at))
                      : "A little note"}
                  </small>
                  <strong>{letter.title}</strong>
                </span>

                <span className="space-live-chevron">
                  {openId === letter.id ? "−" : "+"}
                </span>
              </button>

              {openId === letter.id && (
                <div className="space-live-body">
                  {letter.body.split(/\n\s*\n/).map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}

                  <div className="space-live-sign">
                    Forever yours, {relationship.yourName} ❤️
                  </div>

                  <button
                    type="button"
                    className={`space-letter-heart-button${letter.is_hearted ? " is-hearted" : ""}`}
                    onClick={() => void toggleHeart(letter)}
                    disabled={savingLetterId !== null}
                    aria-pressed={Boolean(letter.is_hearted)}
                    aria-label={
                      letter.is_hearted
                        ? "Remove your heart from this letter"
                        : "Send a heart for this letter"
                    }
                  >
                    <Heart
                      size={18}
                      fill={letter.is_hearted ? "currentColor" : "none"}
                    />
                    {savingLetterId === letter.id
                      ? "Saving..."
                      : letter.is_hearted
                        ? "You sent a heart"
                        : "Send a heart"}
                  </button>

                  {reactionError && savingLetterId === null && (
                    <p className="space-letter-reaction-error" role="alert">
                      {reactionError}
                    </p>
                  )}

                  <button
                    type="button"
                    className="space-letter-reply-button"
                    onClick={() => onReplyToLetter(letter)}
                  >
                    <MessageCircleHeart size={17} />
                    Reply to this letter
                  </button>
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

function Journey({ relationship, elapsed, now, anniversary, startLabel }: { relationship: Relationship; elapsed: ReturnType<typeof duration>; now: Date | null; anniversary: { dateTime: string; label: string } | null; startLabel: string }) {
  return <OurJourney chapters={relationship.journey} dreams={relationship.futureDreams} elapsed={elapsed} ready={now !== null} now={now} anniversary={anniversary} startLabel={startLabel} />;
}

function Surprises() {
  const [letterOpen, setLetterOpen] = useState(false);
  const [teddyOpen, setTeddyOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [surprises, setSurprises] = useState<RemoteSurprise[]>([]);
  const [openSurprise, setOpenSurprise] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const response = await fetch("/api/private/surprises", { cache: "no-store" });
        if (!response.ok) return;
        const data = await response.json();
        if (alive) setSurprises(data.surprises ?? []);
      } catch {
        // Keep the original anniversary surprises usable.
      }
    };

    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  async function revealSurprise(item: RemoteSurprise) {
    setOpenSurprise((current) => current === item.id ? null : item.id);
    if (openSurprise === item.id) return;

    try {
      const response = await fetch("/api/private/surprises", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });

      if (response.ok) {
        setSurprises((current) =>
          current.map((entry) =>
            entry.id === item.id
              ? { ...entry, viewed_at: entry.viewed_at || new Date().toISOString() }
              : entry
          )
        );
      }
    } catch {
      // Content stays available if the view receipt cannot be sent.
    }
  }

  return (
    <>
      <motion.button className="sl-open-button" type="button" onClick={() => setLetterOpen(true)} whileTap={{ scale: 0.98 }}>
        <span className="sl-open-icon"><Heart size={22} fill="currentColor" /></span>
        <span className="sl-open-copy"><strong>Open Your Surprise ❤️</strong><small>A letter, written just for you</small></span>
      </motion.button>
      <motion.button className="surprise-card glass" onClick={() => setTeddyOpen(true)} whileTap={{ scale: 0.98 }}>
        <Sparkles size={25} /><h3>Tap for your anniversary surprise</h3><p>There is something special hidden here…</p>
      </motion.button>
      <div className="secret-row">
        <div className="secret-card glass"><LockKeyhole /><span>Another secret</span></div>
        <button type="button" className="secret-card glass secret-button" onClick={() => setReminderOpen(true)}><Gift /><span>Little reminder</span></button>
      </div>
      <SurpriseLetter open={letterOpen} onClose={() => setLetterOpen(false)} />
      <TeddySurprise open={teddyOpen} onClose={() => setTeddyOpen(false)} />
      <LittleReminder open={reminderOpen} onClose={() => setReminderOpen(false)} />

      {surprises.length > 0 && (
        <section className="space-live-section space-live-surprises">
          <header>
            <span>A LITTLE SOMETHING FROM ME</span>
            <h3>Surprises for you</h3>
            <p>Open these whenever you need a little reminder of us.</p>
          </header>

          {surprises.map((item) => (
            <article
              className={`space-live-card${openSurprise === item.id ? " is-open" : ""}`}
              key={item.id}
            >
              <button
                type="button"
                className="space-live-card-head"
                aria-expanded={openSurprise === item.id}
                onClick={() => void revealSurprise(item)}
              >
                <span className="space-live-heart"><Gift size={19} /></span>
                <span>
                  <small>
                    {item.publish_at
                      ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(item.publish_at))
                      : "Just for you"}
                  </small>
                  <strong>A little surprise ❤️</strong>
                </span>
                <span className="space-live-chevron">{openSurprise === item.id ? "−" : "+"}</span>
              </button>

              {openSurprise === item.id && (
                <div className="space-live-body">
                  <p>{item.body}</p>
                  <div className="space-live-sign">Always thinking of you ❤️</div>
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </>
  );
}

function More({ relationship, elapsed, logout, avatarSrc, hasCustomPhoto, onPhotoChange }: { relationship: Relationship; elapsed: ReturnType<typeof duration>; logout: () => Promise<void>; avatarSrc: string; hasCustomPhoto: boolean; onPhotoChange: (photo: string | null) => void }) {
  const [photoError, setPhotoError] = useState("");

  async function handlePhotoPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPhotoError("");
    try { onPhotoChange(await prepareProfilePhoto(file)); }
    catch { setPhotoError("That photo couldn’t be used. Please try a different one."); }
  }

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const startLabel = new Intl.DateTimeFormat("en", { month: "long", day: "numeric", year: "numeric" }).format(new Date(`${relationship.startDate}T12:00:00`));
  const stats = [
    { value: elapsed.years, label: elapsed.years === 1 ? "Year" : "Years" },
    { value: elapsed.months, label: elapsed.months === 1 ? "Month" : "Months" },
    { value: elapsed.days, label: elapsed.days === 1 ? "Day" : "Days" },
  ];

  useEffect(() => {
    if (!confirmOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !loggingOut) setConfirmOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmOpen, loggingOut]);

  async function confirmLogout() {
    setLoggingOut(true);
    try { await logout(); } catch { setLoggingOut(false); }
  }

  return <div className="more-view">
    <article className="glass">
      <header className="more-header">
        <h2>Settings &amp; Info</h2>
      </header>

      <div className="section profile-section">
        <div className="profile-card">
          <div className="avatar-edit">
            <div className="avatar large">{avatarSrc ? <img src={avatarSrc} alt="Profile photo" /> : <span>{relationship.girlfriendName.slice(0, 1)}</span>}</div>
            <label className="avatar-camera" aria-label={avatarSrc ? "Change profile photo" : "Add profile photo"}>
              <Camera size={13} strokeWidth={2} aria-hidden="true" />
              <input type="file" accept="image/*" hidden onChange={handlePhotoPick} />
            </label>
          </div>
          <div className="profile-card-copy">
            <strong>{relationship.girlfriendName}</strong>
            <span className="profile-card-sub">{relationship.yourName}</span>
            <span className="profile-chip"><Heart size={10} fill="currentColor" aria-hidden="true" />Together since {startLabel}</span>
          </div>
        </div>
        <div className="photo-actions">
          <label className="photo-action"><Camera size={13} aria-hidden="true" />{avatarSrc ? "Change photo" : "Add a photo"}<input type="file" accept="image/*" hidden onChange={handlePhotoPick} /></label>
          {hasCustomPhoto && <button type="button" className="photo-action photo-remove" onClick={() => { setPhotoError(""); onPhotoChange(null); }}>Remove</button>}
        </div>
        {photoError && <span className="photo-error" role="alert">{photoError}</span>}
      </div>

      <div className="section">
        <h3>Anniversary</h3>
        <div className="anniv-stats" aria-label={`${elapsed.years} years, ${elapsed.months} months, ${elapsed.days} days together`}>
          {stats.map((stat) => <div key={stat.label} className="anniv-stat"><strong>{stat.value}</strong><span>{stat.label}</span></div>)}
        </div>
        <span className="anniv-note">Counting every day since {startLabel}</span>
      </div>

      <div className="section appearance-section">
        <h3>Appearance</h3>
        <p className="appearance-description">A little light, a little night, or follow your device.</p>
        <ThemeControl />
      </div>

      <div className="section">
        <h3>Future Dreams</h3>
        <ul className="dream-list">{relationship.futureDreams.map((dream, index) => <li key={index} className="dream-item"><Heart size={12} fill="currentColor" /><span>{dream}</span></li>)}</ul>
      </div>

      <div className="section">
        <h3>About This Space</h3>
        <p className="text-sm text-muted">Your private space to celebrate love.</p>
        <p className="text-sm text-muted">Version 0.0.7</p>
      </div>
    </article>

    <button className="logout-button" type="button" onClick={() => setConfirmOpen(true)}>
      <LogOut size={16} strokeWidth={2} aria-hidden="true" /><span>Log out</span>
    </button>

    {confirmOpen && typeof document !== "undefined" && createPortal(
      <div className="logout-backdrop" role="presentation" onClick={() => { if (!loggingOut) setConfirmOpen(false); }}>
        <div className="logout-dialog" role="alertdialog" aria-modal="true" aria-labelledby="logout-title" aria-describedby="logout-desc" onClick={(event) => event.stopPropagation()}>
          <div className="logout-dialog-icon" aria-hidden="true"><LogOut size={20} /></div>
          <h3 id="logout-title">Leave our space?</h3>
          <p id="logout-desc">You’ll need our special code to come back in.</p>
          <div className="logout-dialog-actions">
            <button type="button" className="logout-stay" onClick={() => setConfirmOpen(false)} disabled={loggingOut} autoFocus>Stay</button>
            <button type="button" className="logout-confirm" onClick={confirmLogout} disabled={loggingOut}>{loggingOut ? "Logging out…" : "Log out"}</button>
          </div>
        </div>
      </div>,
      document.body,
    )}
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
