"use client";

import { CheckCheck, ChevronLeft, Eraser, Heart, Inbox, MessageCircleHeart, Mic, Send } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ConfirmDialog, formatDuration, VoiceNote, VoiceRecorder } from "../chat-extras";
import { jumpToMessage, ReplyBar, ReplyQuote, ReplyRow } from "../chat-reply";
import type { ChatMessage } from "@/lib/message-types";
import { MESSAGE_MAX } from "@/lib/message-types";
import { dayLabel, formatStamp, formatTime, fromHer, repliedIds, unreadCount, useAdminMessages } from "./messages-data";
import "./admin-messages.css";

const TABS = ["All", "Unread", "Replied"] as const;
type Tab = (typeof TABS)[number];

const EMPTY: Record<Tab, { title: string; text: string }> = {
  All: { title: "No messages yet", text: "When she writes to you from Our Space, her messages will appear here." },
  Unread: { title: "Nothing unread", text: "You have read everything she has sent. 💗" },
  Replied: { title: "No replies yet", text: "Messages you have answered will be listed here." },
};

function LetterReplyContext({ title }: { title: string }) {
  return (
    <span className="adm-letter-context">
      <MessageCircleHeart size={13} aria-hidden />
      <span>Reply to Love Letter: <strong>{title}</strong></span>
    </span>
  );
}

export default function MessagesView({ herName }: { herName: string }) {
  const { messages, error, reload, setMessages, herClearedAt, setHerClearedAt } = useAdminMessages();
  const [tab, setTab] = useState<Tab>("All");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [focusId, setFocusId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState("");
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  // Phone only: show the conversation or the inbox, one at a time.
  const [mobileView, setMobileView] = useState<"chat" | "inbox">("chat");
  const body = useRef<HTMLDivElement>(null);
  const thread = useRef<HTMLElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  // The reply box grows as you type a longer message (like WhatsApp), up to about five lines, then scrolls inside itself.
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    const box = body.current;
    const stick = box ? box.scrollHeight - box.scrollTop - box.clientHeight < 80 : false;
    el.style.height = "auto";
    const max = parseFloat(getComputedStyle(el).maxHeight) || 122;
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
    if (box && stick) box.scrollTop = box.scrollHeight;
  }, [draft]);

  const list = useMemo(() => messages ?? [], [messages]);
  const hers = useMemo(() => fromHer(list), [list]);
  const byId = useMemo(() => new Map(list.map((m) => [m.id, m])), [list]);
  const nameOf = (sender: "her" | "admin") => (sender === "her" ? herName : "You");
  const unread = unreadCount(list);
  const replied = useMemo(() => repliedIds(list), [list]);
  const visible = useMemo(() => {
    const filtered = tab === "Unread" ? hers.filter((m) => !m.read_at) : tab === "Replied" ? hers.filter((m) => replied.has(m.id)) : hers;
    return [...filtered].reverse();
  }, [hers, replied, tab]);

  // Keep the conversation scrolled to the newest message (unless you jumped to a specific one).
  useEffect(() => {
    const box = body.current;
    if (box && !focusId) box.scrollTop = box.scrollHeight;
  }, [list.length, focusId, mobileView]);

  // Where her screen was cleared: the first message after that moment (-1 = nothing newer yet).
  const clearedIndex = useMemo(() => {
    if (!herClearedAt) return -1;
    const cleared = Date.parse(herClearedAt);
    return list.findIndex((m) => Date.parse(m.created_at) > cleared);
  }, [herClearedAt, list]);

  const markRead = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/messages", { method: "PATCH" });
      if (!response.ok) return;
      const now = new Date().toISOString();
      setMessages((current) => current && current.map((m) => (m.sender === "her" && !m.read_at ? { ...m, read_at: now } : m)));
    } catch { /* it will be marked on the next try */ }
  }, [setMessages]);

  function openMessage(id: string) {
    setFocusId(id);
    setMobileView("chat");
    if (unread > 0) void markRead();
    thread.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    window.setTimeout(() => {
      const box = body.current;
      const target = box?.querySelector<HTMLElement>(`[data-id="${id}"]`);
      if (box && target) box.scrollTo({ top: Math.max(0, target.offsetTop - 70), behavior: "smooth" });
    }, 60);
  }

  const addSaved = useCallback((saved: ChatMessage) => {
    setMessages((current) => (current?.some((m) => m.id === saved.id) ? current : [...(current ?? []), saved]));
  }, [setMessages]);

  async function clearHerChat() {
    setClearing(true);
    setClearError("");
    try {
      const response = await fetch("/api/admin/messages/clear", { method: "POST" });
      if (response.status === 401) { window.location.reload(); return; }
      const data = (await response.json().catch(() => null)) as { clearedAt?: string; message?: string } | null;
      if (!response.ok || !data?.clearedAt) throw new Error(data?.message || "clear-failed");
      setHerClearedAt(data.clearedAt);
      setConfirmClear(false);
    } catch (problem) {
      setClearError(problem instanceof Error && problem.message !== "clear-failed" ? problem.message : "Couldn’t clear her chat. Please try again.");
    } finally {
      setClearing(false);
    }
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setSendError("");
    try {
      const response = await fetch("/api/admin/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: text, ...(replyingTo ? { reply_to_id: replyingTo.id } : {}) }) });
      if (response.status === 401) { window.location.reload(); return; }
      const data = (await response.json().catch(() => null)) as { message?: { id: string } | string } | null;
      if (!response.ok || !data || typeof data.message !== "object") throw new Error(typeof data?.message === "string" ? data.message : "send-failed");
      addSaved(data.message as ChatMessage);
      setDraft("");
      setReplyingTo(null);
      setFocusId(null);
      if (unread > 0) void markRead();
    } catch (problem) {
      setSendError(problem instanceof Error && problem.message !== "send-failed" ? problem.message : "Your reply didn’t send. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const loading = messages === null && !error;
  let lastDay = "";

  return (
    <div className={`ad-page adm-page is-${mobileView}`}>
      <header className="ad-pagehead">
        <span className="ad-icon ad-icon-lg"><MessageCircleHeart size={22} strokeWidth={1.7} aria-hidden /></span>
        <div>
          <h1>Messages</h1>
          <p>Everything she sends you, and your replies, in one place.</p>
        </div>
      </header>

      <div className="ad-tabs" role="tablist" aria-label="Messages filters">
        {TABS.map((name) => (
          <button key={name} type="button" role="tab" aria-selected={tab === name} className={`ad-tab${tab === name ? " is-active" : ""}`} onClick={() => setTab(name)}>
            {name}{name === "Unread" && unread > 0 && <span className="adm-count" aria-label={`${unread} unread`}>{unread}</span>}
          </button>
        ))}
      </div>

      {error && <p className="adm-error" role="alert">{error} <button type="button" onClick={() => void reload()}>Try again</button></p>}

      <button type="button" className="ad-btn adm-back" onClick={() => { setFocusId(null); setMobileView("chat"); }}><ChevronLeft size={16} aria-hidden /> Back to chat</button>

      <div className="adm-grid">
        <section className="ad-card adm-inbox" aria-label="Messages list">
          <div className="adm-inbox-head">
            <span>{hers.length} {hers.length === 1 ? "message" : "messages"} from {herName}</span>
            {unread > 0 && <button type="button" onClick={() => void markRead()}>Mark all as read</button>}
          </div>
          {loading ? (
            <div className="adm-state"><span className="ad-empty-heart adm-loading"><Heart size={26} fill="currentColor" aria-hidden /></span><p role="status">Loading messages…</p></div>
          ) : visible.length === 0 ? (
            <div className="adm-state">
              <span className="ad-empty-heart"><Heart size={26} fill="currentColor" aria-hidden /></span>
              <h2>{EMPTY[tab].title}</h2>
              <p>{EMPTY[tab].text}</p>
            </div>
          ) : (
            <div className="adm-rows">
              {visible.map((m) => (
                <button key={m.id} type="button" className={`adm-row${!m.read_at ? " is-unread" : ""}${focusId === m.id ? " is-focus" : ""}`} onClick={() => openMessage(m.id)}>
                  <span className="adm-row-top">
                    {!m.read_at && <span className="adm-unread-dot" aria-label="Unread" />}
                    <strong>{herName}</strong>
                    {replied.has(m.id) && <span className="ad-chip">Replied</span>}
                    <time dateTime={m.created_at}>{formatStamp(m.created_at)}</time>
                  </span>
                  {m.reply_to_letter_id && (
                    <LetterReplyContext title={m.reply_to_letter_title || "Love Letter"} />
                  )}
                  <span className="adm-row-body">
                    {m.kind === "voice" ? <><Mic size={14} className="adm-voice-icon" aria-hidden /> Voice note{m.audio_duration_ms ? ` · ${formatDuration(m.audio_duration_ms)}` : ""}</> : m.body}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="ad-card adm-thread" aria-label="Conversation" ref={thread}>
          <div className="adm-thread-head">
            <button type="button" className="adm-open-inbox" onClick={() => setMobileView("inbox")} aria-label={unread > 0 ? `Open inbox, ${unread} unread` : "Open inbox"}><Inbox size={19} aria-hidden />{unread > 0 && <i>{unread}</i>}</button>
            <strong>{herName}</strong>
            <span>{list.length} {list.length === 1 ? "message" : "messages"}</span>
            <button type="button" className="adm-clear" onClick={() => { setClearError(""); setConfirmClear(true); }} disabled={list.length === 0}><Eraser size={14} aria-hidden /> Clear Her Chat</button>
          </div>
          <div className="adm-thread-body" ref={body}>
            {list.length === 0 && !loading && <p className="ad-muted" style={{ margin: "auto", textAlign: "center" }}>Your conversation will appear here. You can also write to her first.</p>}
            {list.map((m, index) => {
              const day = dayLabel(m.created_at);
              const separator = day !== lastDay;
              lastDay = day;
              const mine = m.sender === "admin";
              const marker = herClearedAt && index === clearedIndex;
              const original = m.reply_to_id ? byId.get(m.reply_to_id) : undefined;
              return (
                <div key={m.id} style={{ display: "contents" }}>
                  {marker && <ClearedMarker at={herClearedAt} />}
                  {separator && <span className="adm-day">{day}</span>}
                  <ReplyRow mine={mine} dataId={m.id} onReply={() => { setReplyingTo(m); field.current?.focus(); }}>
                    <div className={`adm-bubble ${mine ? "adm-me" : "adm-her"}${focusId === m.id ? " is-focus" : ""}`}>
                      {m.reply_to_id && <ReplyQuote original={original} name={original ? nameOf(original.sender) : ""} onJump={(id) => jumpToMessage(body.current, id)} />}
                      {m.reply_to_letter_id && (
                        <LetterReplyContext title={m.reply_to_letter_title || "Love Letter"} />
                      )}
                      {m.kind === "voice" && m.audio_url ? <VoiceNote src={m.audio_url} durationMs={m.audio_duration_ms ?? 0} peaks={m.audio_peaks} seed={m.id} /> : m.body}
                      <small>
                        {formatTime(m.created_at)}
                        {mine && m.read_at && <><CheckCheck size={13} aria-hidden /> Seen {formatTime(m.read_at)}</>}
                        {!mine && !m.read_at && <span className="adm-new">New</span>}
                      </small>
                    </div>
                  </ReplyRow>
                </div>
              );
            })}
            {herClearedAt && clearedIndex === -1 && list.length > 0 && <ClearedMarker at={herClearedAt} />}
          </div>
          {sendError && <p className="adm-error" role="alert">{sendError}</p>}
          {replyingTo && <div className="adm-replybar"><ReplyBar original={replyingTo} name={nameOf(replyingTo.sender)} onCancel={() => setReplyingTo(null)} /></div>}
          <VoiceRecorder signUrl="/api/admin/voice/sign" messageUrl="/api/admin/messages" tone="admin" replyToId={replyingTo?.id ?? null} onSaved={(saved) => { addSaved(saved); setReplyingTo(null); setFocusId(null); if (unread > 0) void markRead(); }}>
            {(mic) => (
              <form className="ad-reply" onSubmit={send}>
                {/* A one-line textarea (not an input), so Chrome does not show its password / card / address bar above the keyboard. Enter still sends. */}
                <textarea ref={field} rows={1} autoComplete="off" enterKeyHint="send" value={draft} maxLength={MESSAGE_MAX} onChange={(event) => setDraft(event.target.value)} placeholder="Write a reply…" aria-label="Reply" onKeyDown={(event) => { if (event.key === "Escape" && replyingTo) setReplyingTo(null); else if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
                {mic}
                <button type="submit" className="ad-send" disabled={sending || !draft.trim()} aria-label="Send reply"><Send size={16} aria-hidden /></button>
              </form>
            )}
          </VoiceRecorder>
        </section>
      </div>

      <ConfirmDialog
        open={confirmClear}
        tone="admin"
        title="Clear her chat?"
        message={`Everything so far, including voice notes, will disappear from ${herName}’s chat screen, even if she is offline. You will still see the full conversation here, and nothing is deleted. New messages will appear for her as normal.`}
        confirmLabel="Clear her chat"
        busy={clearing}
        error={clearError}
        onConfirm={() => void clearHerChat()}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}

/** Shown in the conversation where her chat screen was cleared. Everything above it is still here for you. */
function ClearedMarker({ at }: { at: string }) {
  return <div className="adm-cleared" role="note">Her chat was cleared · {formatStamp(at)}<small>She can’t see anything above this line. You still can.</small></div>;
}