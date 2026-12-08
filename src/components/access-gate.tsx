"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Delete, Heart, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, useState } from "react";
import HeartParticles from "./heart-particles";
import FloatingHearts from "./floating-hearts";
import { useBackgroundMusic } from "./background-music";

export default function AccessGate() {
  const shouldReduceMotion = useReducedMotion();
  const router = useRouter();
  const music = useBackgroundMusic();
  const [digits, setDigits] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  function appendDigit(digit: string) {
    if (digits.length >= 4 || loading) return;
    setDigits((current) => current.length < 4 ? [...current, digit] : current);
    setError("");
  }

  function deleteDigit() {
    if (loading) return;
    setDigits((current) => current.slice(0, -1));
    setError("");
  }

  function handleKeypadKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    if (/^\d$/.test(event.key)) {
      event.preventDefault();
      appendDigit(event.key);
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      deleteDigit();
    } else if (event.key === "Enter") {
      event.preventDefault();
      void unlock();
    }
  }

  async function unlock() {
    const pin = digits.join("");
    if (pin.length !== 4 || loading) return;
    music.prime(); // this tap lets the browser play sound later
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/unlock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Oops! That's not our special date 💗");
      try { window.localStorage.setItem("our-space-last-active", String(Date.now())); } catch { /* storage unavailable */ }
      music.start();
      setSuccess(true);
      setTimeout(() => router.refresh(), 3_200);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Oops! That's not our special date 💗");
      music.cancel();
      setDigits([]);
      setLoading(false);
    }
  }

  return (
    <main className="space-shell gate-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <motion.section className="gate-phone" initial={false} animate={{ opacity: 1, scale: 1 }}>
        <FloatingHearts variant="phone" />
        <AnimatePresence mode="wait">
          {success ? (
            <motion.div className="unlock-success" key="success" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <motion.div className="success-heart" initial={shouldReduceMotion ? false : { scale: 0 }} animate={{ scale: 1 }} transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.55, ease: "easeOut" }}><Heart fill="currentColor" /><HeartParticles /></motion.div>
              <p>Welcome to our little world</p>
            </motion.div>
          ) : (
            <motion.div className="gate-content" key="gate" exit={{ opacity: 0, filter: "blur(12px)", scale: 1.05 }}>
              <div className="gate-art" aria-hidden="true">
                <div className="orbit orbit-a" /><div className="orbit orbit-b" />
                <motion.div className="crystal-heart heart-login" animate={shouldReduceMotion ? { scale: 1, y: 0 } : { scale: [1, 1.065, 1, 1.045, 1, 1], y: [0, -3, 0, -2, 0, 0] }} transition={shouldReduceMotion ? { duration: 0 } : { duration: 2.8, times: [0, 0.08, 0.2, 0.32, 0.44, 1], repeat: Infinity, ease: "easeInOut" }}><Heart fill="currentColor" strokeWidth={1} /><HeartParticles /></motion.div>
                <span className="spark s1">✦</span><span className="spark s2">✦</span><span className="mini-heart">♡</span>
              </div>
              <h1 className="script-title">Our Space</h1>
              <p className="gate-subtitle">A special place, just for you <span>❤️</span></p>
              <section className="password-card glass" aria-label="Enter Our Password">
                <LockKeyhole className="lock-icon" size={21} fill="currentColor" />
                <h2>Enter Our Password</h2><p>Our special code <span>❤️</span></p>
                <motion.div className="pin-row" role="group" aria-label={`${digits.length} of 4 password digits entered`} animate={error ? { x: [-8, 8, -5, 5, 0] } : {}} transition={{ duration: 0.42 }}>
                  {Array.from({ length: 4 }, (_, index) => (
                    <motion.span
                      key={index}
                      className={`pin-slot${index === digits.length && digits.length < 4 ? " is-current" : ""}${digits[index] ? " is-filled" : ""}`}
                      aria-label={digits[index] ? `Digit ${index + 1} entered` : `Digit ${index + 1} empty`}
                      aria-hidden="true"
                      initial={false}
                      animate={{ scale: digits[index] ? [1, 1.08, 1] : 1 }}
                      transition={{ duration: 0.2 }}
                    >
                      {digits[index] ? <span className="pin-dot" /> : null}
                    </motion.span>
                  ))}
                </motion.div>
                <AnimatePresence>{error && <motion.p className="error-message" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{error}</motion.p>}</AnimatePresence>
              </section>
              <div className="pin-keypad" role="group" aria-label="Numeric password keypad" tabIndex={0} onKeyDown={handleKeypadKey}>
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
                  <motion.button key={digit} className="keypad-button keypad-digit" type="button" aria-label={`Enter ${digit}`} disabled={loading || digits.length >= 4} whileTap={{ scale: 0.94 }} onClick={() => appendDigit(digit)}>
                    {digit}
                  </motion.button>
                ))}
                <motion.button className="keypad-button keypad-delete" type="button" aria-label="Delete last digit" disabled={loading || digits.length === 0} whileTap={{ scale: 0.94 }} onClick={deleteDigit}>
                  <Delete size={22} strokeWidth={2.2} />
                </motion.button>
                <motion.button className="keypad-button keypad-digit" type="button" aria-label="Enter 0" disabled={loading || digits.length >= 4} whileTap={{ scale: 0.94 }} onClick={() => appendDigit("0")}>
                  0
                </motion.button>
                <motion.button className="keypad-button keypad-confirm" type="button" aria-label={loading ? "Checking password" : "Confirm password"} disabled={loading || digits.length !== 4} whileTap={{ scale: 0.94 }} onClick={() => void unlock()}>
                  {loading ? <span className="keypad-loading" aria-hidden="true" /> : <Check size={24} strokeWidth={2.8} />}
                </motion.button>
              </div>
              <footer><span>FOREVER &amp; ALWAYS</span><Heart size={11} fill="currentColor" /></footer>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.section>
    </main>
  );
}