"use client";

import { motion } from "framer-motion";
import { MessageCircleHeart, Send, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/message-types";
import { MESSAGE_MAX } from "@/lib/message-types";
import { jumpToMessage, ReplyBar, ReplyQuote, ReplyRow } from "./chat-reply";
import { ConfirmDialog, VoiceNote, VoiceRecorder } from "./chat-extras";
import "./chat-view.css";

const POLL_MS = 8000;

type LetterReply = {
  id: string;
  title: string;
};

function stamp(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const time = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(date);
  if (date.toDateString() === new Date().toDateString()) return time;
  return `${new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date)}, ${time}`;
}

export default function ChatView({
  intro,
  partnerName = "Them",
  replyToLetter = null,
  onClearLetterReply,
}: {
  intro: readonly string[];
  partnerName?: string;
  replyToLetter?: LetterReply | null;
  onClearLetterReply?: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [sendError, setSendError] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState("");
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const busy = useRef(false);
  const epoch = useRef(0);

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const started = epoch.current;
    try {
      const response = await fetch("/api/messages", { cache: "no-store" });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok) throw new Error("load-failed");
      const data = (await response.json()) as { messages: ChatMessage[] };
      if (started !== epoch.current) return;
      setMessages(data.messages);
      setLoadError("");

      if (data.messages.some((m) => m.sender === "admin" && !m.read_at)) {
        const seen = await fetch("/api/messages", { method: "PATCH" }).catch(() => null);
        if (seen?.ok) {
          const now = new Date().toISOString();
          setMessages((current) =>
            current && current.map((m) =>
              m.sender === "admin" && !m.read_at ? { ...m, read_at: now } : m
            )
          );
        }
      }
    } catch {
      setLoadError("Couldn’t reach our messages. Check your connection.");
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    void load();
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = window.setInterval(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  // Keep the chat exactly as tall as the visible screen, so the message box stays above the phone keyboard.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const fit = () => {
      root.style.setProperty("--chat-vh", `${Math.round(viewport.height)}px`);
      if (viewport.offsetTop > 0) window.scrollTo(0, 0);
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
      root.style.removeProperty("--chat-vh");
    };
  }, []);

  // The message box grows as she types a longer message (like WhatsApp), up to about five lines, then scrolls inside itself.
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    const box = scroller.current;
    const stick = box ? box.scrollHeight - box.scrollTop - box.clientHeight < 80 : false;
    el.style.height = "auto";
    const max = parseFloat(getComputedStyle(el).maxHeight) || 119;
    el.style.height = `${Math.min(el.scrollHeight, max)}px`;
    el.style.overflowY = el.scrollHeight > max ? "auto" : "hidden";
    if (box && stick) box.scrollTop = box.scrollHeight;
  }, [draft]);

  // When she taps the message box and the keyboard opens, drop to the latest message.
  useEffect(() => {
    const input = field.current;
    const viewport = window.visualViewport;
    const timers: number[] = [];
    const toLast = () => {
      const box = scroller.current;
      if (box) box.scrollTop = box.scrollHeight;
    };
    const onFocus = () => {
      // The keyboard takes a moment to slide up and resize the screen, so repeat a few times.
      toLast();
      [60, 200, 400, 700].forEach((ms) => timers.push(window.setTimeout(toLast, ms)));
    };
    const onResize = () => {
      if (document.activeElement === field.current) toLast();
    };
    input?.addEventListener("focus", onFocus);
    viewport?.addEventListener("resize", onResize);
    return () => {
      input?.removeEventListener("focus", onFocus);
      viewport?.removeEventListener("resize", onResize);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Focus the composer when a Love Letter reply is opened.
  useEffect(() => {
    if (replyToLetter) {
      setReplyingTo(null);
      field.current?.focus();
    }
  }, [replyToLetter?.id]);

  const byId = useMemo(
    () => new Map((messages ?? []).map((m) => [m.id, m])),
    [messages]
  );

  const nameOf = (sender: "her" | "admin") =>
    sender === "her" ? "You" : partnerName;

  function startReply(message: ChatMessage) {
    const box = scroller.current;
    const atBottom = box
      ? box.scrollHeight - box.scrollTop - box.clientHeight < 80
      : false;

    onClearLetterReply?.();
    setReplyingTo(message);
    field.current?.focus();

    if (atBottom) {
      window.requestAnimationFrame(() => {
        if (scroller.current) {
          scroller.current.scrollTop = scroller.current.scrollHeight;
        }
      });
    }
  }

  const count = messages?.length ?? 0;

  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [count]);

  const addSaved = useCallback((saved: ChatMessage) => {
    setMessages((current) =>
      current?.some((m) => m.id === saved.id)
        ? current
        : [...(current ?? []), saved]
    );
  }, []);

  async function clearChat() {
    setClearing(true);
    setClearError("");
    try {
      const response = await fetch("/api/messages/clear", { method: "POST" });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      if (!response.ok) throw new Error("clear-failed");

      epoch.current += 1;
      setMessages([]);
      setReplyingTo(null);
      onClearLetterReply?.();
      setConfirming(false);
    } catch {
      setClearError("Couldn’t clear the chat. Please try again.");
    } finally {
      setClearing(false);
    }
  }

  function cancelReply() {
    setReplyingTo(null);
    onClearLetterReply?.();
  }

  async function send() {
    const body = draft.trim();
    if (!body || sending) return;

    setSending(true);
    setSendError("");

    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body,
          ...(replyToLetter
            ? { reply_to_letter_id: replyToLetter.id }
            : replyingTo
              ? { reply_to_id: replyingTo.id }
              : {}),
        }),
      });

      if (response.status === 401) {
        window.location.reload();
        return;
      }

      const data = (await response.json().catch(() => null)) as
        | { message?: ChatMessage | string }
        | null;

      if (!response.ok || !data || typeof data.message !== "object") {
        throw new Error(
          typeof data?.message === "string" ? data.message : "send-failed"
        );
      }

      addSaved(data.message);
      setDraft("");
      setReplyingTo(null);
      onClearLetterReply?.();
    } catch (error) {
      setSendError(
        error instanceof Error && error.message !== "send-failed"
          ? error.message
          : "That didn’t send. Please try again."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="chat-view">
      <div className="chat-status">
        <span /> Private with us
        <button
          type="button"
          className="chat-clear"
          onClick={() => {
            setClearError("");
            setConfirming(true);
          }}
          disabled={count === 0}
        >
          <Trash2 size={12} strokeWidth={2.2} aria-hidden="true" />
          Clear chat
        </button>
      </div>

      <div className="messages" ref={scroller}>
        {intro.map((line) => (
          <div key={line} className="bubble theirs">
            {line}
          </div>
        ))}

        {(messages ?? []).map((m) => {
          const original = m.reply_to_id
            ? byId.get(m.reply_to_id)
            : undefined;

          return (
            <ReplyRow
              key={m.id}
              mine={m.sender === "her"}
              dataId={m.id}
              onReply={() => startReply(m)}
            >
              <motion.div
                className={m.sender === "her" ? "bubble mine" : "bubble theirs"}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {m.reply_to_letter_id && (
                  <div className="chat-letter-message-context">
                    <MessageCircleHeart size={14} aria-hidden="true" />
                    <div>
                      <span>Replying to Love Letter</span>
                      <strong>{m.reply_to_letter_title || "Love Letter"}</strong>
                    </div>
                  </div>
                )}

                {m.reply_to_id && (
                  <ReplyQuote
                    original={original}
                    name={original ? nameOf(original.sender) : ""}
                    onJump={(id) => jumpToMessage(scroller.current, id)}
                  />
                )}

                {m.kind === "voice" && m.audio_url ? (
                  <VoiceNote
                    src={m.audio_url}
                    durationMs={m.audio_duration_ms ?? 0}
                    peaks={m.audio_peaks}
                    seed={m.id}
                  />
                ) : (
                  m.body
                )}

                <small className="chat-time">{stamp(m.created_at)}</small>
              </motion.div>
            </ReplyRow>
          );
        })}
      </div>

      {messages === null && !loadError && (
        <p className="chat-note" role="status">
          Loading our messages…
        </p>
      )}

      {loadError && (
        <p className="chat-note" role="alert">
          {loadError}
          <button type="button" onClick={() => void load()}>
            Try again
          </button>
        </p>
      )}

      {sendError && (
        <p className="chat-note" role="alert">
          {sendError}
        </p>
      )}

      {replyingTo && (
        <ReplyBar
          original={replyingTo}
          name={nameOf(replyingTo.sender)}
          onCancel={() => setReplyingTo(null)}
        />
      )}

      {replyToLetter && (
        <div className="chat-letter-reply">
          <div>
            <span>Replying to Love Letter</span>
            <strong>{replyToLetter.title}</strong>
          </div>
          <button
            type="button"
            onClick={cancelReply}
            aria-label="Cancel Love Letter reply"
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      )}

      <VoiceRecorder
        signUrl="/api/voice/sign"
        messageUrl="/api/messages"
        onSaved={(saved) => {
          addSaved(saved);
          setReplyingTo(null);
          onClearLetterReply?.();
        }}
        replyToId={replyToLetter ? null : replyingTo?.id ?? null}
        replyToLetterId={replyToLetter?.id ?? null}
        tone="her"
      >
        {(mic) => (
          <div className="chat-compose">
            {/* A one-line textarea, so Chrome does not put its password/card bar over the keyboard. */}
            <textarea
              ref={field}
              rows={1}
              autoComplete="off"
              enterKeyHint="send"
              value={draft}
              maxLength={MESSAGE_MAX}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
                else if (event.key === "Escape" && (replyingTo || replyToLetter)) {
                  cancelReply();
                }
              }}
              placeholder="Write something sweet..."
              aria-label="Your message"
            />

            {mic}

            <button
              type="button"
              onClick={() => void send()}
              disabled={sending || !draft.trim()}
              aria-label="Send"
            >
              <Send size={17} />
            </button>
          </div>
        )}
      </VoiceRecorder>

      <ConfirmDialog
        open={confirming}
        title="Clear this chat?"
        message="Everything so far, including voice notes, will be hidden from your chat screen. New messages will still appear."
        confirmLabel="Clear chat"
        busy={clearing}
        error={clearError}
        onConfirm={() => void clearChat()}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}