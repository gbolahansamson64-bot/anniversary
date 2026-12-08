"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, Heart, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { coupons, dailyNotes, promises } from "@/config/reminders";
import "./little-reminder.css";

type Tab = "today" | "coupons" | "promises";
const TABS: { id: Tab; label: string }[] = [
  { id: "today", label: "For today" },
  { id: "coupons", label: "Coupons" },
  { id: "promises", label: "Promises" },
];
const STORAGE_KEY = "our-space-coupons";

function todaysIndex() {
  const start = new Date(new Date().getFullYear(), 0, 0).getTime();
  return Math.floor((Date.now() - start) / 86_400_000) % Math.max(1, dailyNotes.length);
}

function readRedeemed(): Record<string, string> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch { return {}; }
}

export default function LittleReminder({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("today");
  const [noteIndex, setNoteIndex] = useState(0);
  const [redeemed, setRedeemed] = useState<Record<string, string>>({});

  // Start fresh each time the box is opened (only when `open` changes).
  useEffect(() => {
    if (!open) return;
    setTab("today");
    setNoteIndex(todaysIndex());
    setRedeemed(readRedeemed());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function anotherNote() {
    if (dailyNotes.length < 2) return;
    setNoteIndex((current) => {
      let next = current;
      while (next === current) next = Math.floor(Math.random() * dailyNotes.length);
      return next;
    });
  }

  function redeem(id: string) {
    if (redeemed[id]) return;
    const next = { ...redeemed, [id]: new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date()) };
    setRedeemed(next);
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="lr-backdrop" role="dialog" aria-modal="true" aria-label="Little reminder" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <div className="lr-card" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="lr-close" aria-label="Close" onClick={onClose}><X size={18} /></button>
            <h2 className="lr-title">A little reminder</h2>
            <div className="lr-tabs" role="tablist" aria-label="Little reminder sections">
              {TABS.map((item) => (
                <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className="lr-tab" onClick={() => setTab(item.id)}>{item.label}</button>
              ))}
            </div>

            <div className="lr-body">
              {tab === "today" && (
                <div className="lr-today">
                  <Heart size={26} fill="currentColor" className="lr-heart" aria-hidden="true" />
                  <AnimatePresence mode="wait">
                    <motion.p key={noteIndex} className="lr-note" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                      {dailyNotes[noteIndex]}
                    </motion.p>
                  </AnimatePresence>
                  <button type="button" className="lr-button" onClick={anotherNote}>Another one 💗</button>
                </div>
              )}

              {tab === "coupons" && (
                <ul className="lr-list">
                  {coupons.map((coupon) => {
                    const used = redeemed[coupon.id];
                    return (
                      <li key={coupon.id} className={`lr-coupon${used ? " is-used" : ""}`}>
                        <div className="lr-coupon-copy">
                          <strong>{coupon.title}</strong>
                          <small>{used ? `Redeemed on ${used}` : coupon.detail}</small>
                        </div>
                        {used
                          ? <span className="lr-used" aria-label="Redeemed"><Check size={16} /></span>
                          : <button type="button" className="lr-redeem" onClick={() => redeem(coupon.id)}>Redeem</button>}
                      </li>
                    );
                  })}
                  <li className="lr-fineprint">Redeemed one? Tell me, so I can make it happen 😉</li>
                </ul>
              )}

              {tab === "promises" && (
                <ul className="lr-list">
                  {promises.map((promise, index) => (
                    <li key={index} className="lr-promise"><Heart size={13} fill="currentColor" aria-hidden="true" /><span>{promise}</span></li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}