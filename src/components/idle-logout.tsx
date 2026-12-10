"use client";

import { useEffect } from "react";

/** Shared with the PIN screen, which stamps this when she unlocks. */
export const LAST_ACTIVE_KEY = "our-space-last-active";
const FIFTEEN_MINUTES = 15 * 60 * 1000;
const WRITE_EVERY = 10_000;

/**
 * Logs her out after a period with no activity (default: 15 minutes), so the PIN is asked again.
 * It also checks when she comes back to the page (for example after her phone was locked),
 * because browsers pause timers while a page is in the background.
 */
export default function IdleLogout({ timeoutMs = FIFTEEN_MINUTES }: { timeoutMs?: number }) {
  useEffect(() => {
    let timer: number | undefined;
    let lastWrite = 0;
    let leaving = false;
    let lastSeen = Date.now();

    const read = () => {
      try {
        const value = Number(window.localStorage.getItem(LAST_ACTIVE_KEY));
        return Number.isFinite(value) && value > 0 ? value : null;
      } catch { return null; }
    };
    const write = (time: number) => { try { window.localStorage.setItem(LAST_ACTIVE_KEY, String(time)); } catch { /* storage unavailable */ } };

    async function leave() {
      if (leaving) return;
      leaving = true;
      window.clearTimeout(timer);
      try { window.localStorage.removeItem(LAST_ACTIVE_KEY); } catch { /* storage unavailable */ }
      try { await fetch("/api/logout", { method: "POST" }); } catch { /* try the reload anyway */ }
      window.location.reload();
    }

    /** Returns true if she has been idle too long (and starts the logout). */
    function expired() {
      const last = read() ?? lastSeen;
      if (Date.now() - last >= timeoutMs) { void leave(); return true; }
      return false;
    }

    function schedule() {
      window.clearTimeout(timer);
      const last = read() ?? lastSeen;
      timer = window.setTimeout(() => { if (!expired()) schedule(); }, Math.max(1_000, last + timeoutMs - Date.now() + 500));
    }

    function touch() {
      if (leaving) return;
      const now = Date.now();
      lastSeen = now;
      if (now - lastWrite >= WRITE_EVERY) { lastWrite = now; write(now); schedule(); }
    }

    function onReturn() {
      if (document.visibilityState === "hidden") return;
      if (!expired()) touch();
    }

    // If she left a long time ago and the page is just now opening, log out straight away.
    if (!expired()) { lastWrite = Date.now(); write(lastWrite); schedule(); }

    const events = ["pointerdown", "pointermove", "keydown", "touchstart", "wheel", "scroll", "click", "timeupdate"] as const;
    // Capture phase, so scrolling inside the app and a playing video both count as activity.
    for (const name of events) document.addEventListener(name, touch, { capture: true, passive: true });
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("pageshow", onReturn);
    window.addEventListener("focus", onReturn);

    return () => {
      window.clearTimeout(timer);
      for (const name of events) document.removeEventListener(name, touch, { capture: true });
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("pageshow", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [timeoutMs]);

  return null;
}