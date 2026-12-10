"use client";

import { motion } from "framer-motion";
import { Heart } from "lucide-react";

const LAGOS_TIME_ZONE = "Africa/Lagos";
const MELBOURNE_TIME_ZONE = "Australia/Melbourne";

const lagosTimeFormatter = new Intl.DateTimeFormat("en-US-u-nu-latn", {
  timeZone: LAGOS_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});
const melbourneTimeFormatter = new Intl.DateTimeFormat("en-US-u-nu-latn", {
  timeZone: MELBOURNE_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});
const lagosDateFormatter = new Intl.DateTimeFormat("en-NG", {
  timeZone: LAGOS_TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const melbourneDateFormatter = new Intl.DateTimeFormat("en-AU", {
  timeZone: MELBOURNE_TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const melbourneZoneFormatter = new Intl.DateTimeFormat("en-AU", {
  timeZone: MELBOURNE_TIME_ZONE,
  timeZoneName: "short",
});

type AcrossTimeProps = { now: Date | null };

/** Splits a 12-hour time into "08:40:54" and "PM" so the AM/PM can be shown smaller beside it. */
function splitClock(formatter: Intl.DateTimeFormat, now: Date | null) {
  if (!now) return { time: "--:--:--", period: "" };
  const parts = formatter.formatToParts(now);
  const period = parts.find((part) => part.type === "dayPeriod")?.value.toUpperCase() ?? "";
  const time = parts.filter((part) => part.type !== "dayPeriod").map((part) => part.value).join("").trim();
  return { time, period };
}

function ClockText({ clock }: { clock: { time: string; period: string } }) {
  return <>{clock.time}{clock.period ? <span className="zone-clock-period" style={{ marginLeft: "0.3em", fontSize: "0.4em", letterSpacing: "0.1em", fontFamily: "var(--font-ui)", fontWeight: 600 }}>{clock.period}</span> : null}</>;
}

function melbourneZoneName(now: Date | null) {
  if (!now) return "AEST / AEDT";
  return melbourneZoneFormatter.formatToParts(now).find((part) => part.type === "timeZoneName")?.value ?? "AEST / AEDT";
}

export default function AcrossTime({ now }: AcrossTimeProps) {
  const timestamp = now?.toISOString();

  return (
    <motion.section
      className="across-time"
      aria-labelledby="across-time-title"
      initial={false}
      animate={{ opacity: 1, y: 0 }}
    >
      <header className="across-time-heading">
        <p className="across-time-eyebrow">NEAR OR FAR, ALWAYS US</p>
        <h2 id="across-time-title">Together, Across Time</h2>
        <p>Two places, two clocks, one beautiful story.</p>
      </header>

      <div className="across-time-clocks">
        <article className="zone-clock">
          <p className="zone-clock-person">GBOLAHAN</p>
          <h3>Lagos, Nigeria</h3>
          <time className="zone-clock-time" dateTime={timestamp}><ClockText clock={splitClock(lagosTimeFormatter, now)} /></time>
          <div className="zone-clock-details">
            <time dateTime={timestamp}>{now ? lagosDateFormatter.format(now) : "Local date"}</time>
            <span className="zone-clock-zone">WAT</span>
          </div>
        </article>

        <div className="across-time-connector" aria-hidden="true"><Heart size={17} fill="currentColor" /></div>

        <article className="zone-clock zone-clock-love">
          <p className="zone-clock-person">TUNMISE <Heart size={12} fill="currentColor" aria-hidden="true" /></p>
          <h3>Melbourne, Australia</h3>
          <time className="zone-clock-time" dateTime={timestamp}><ClockText clock={splitClock(melbourneTimeFormatter, now)} /></time>
          <div className="zone-clock-details">
            <time dateTime={timestamp}>{now ? melbourneDateFormatter.format(now) : "Local date"}</time>
            <span className="zone-clock-zone">{melbourneZoneName(now)}</span>
          </div>
        </article>
      </div>
    </motion.section>
  );
}