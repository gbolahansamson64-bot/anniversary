
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/lib/message-types";

/** Loads the conversation and keeps it fresh (every few seconds while the tab is visible). */
export function useAdminMessages(pollMs = 8000) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);

  /** When her screen was last cleared (by her or by you). The messages themselves are never removed. */
  const [herClearedAt, setHerClearedAt] = useState<string | null>(null);

  const [error, setError] = useState("");
  const busy = useRef(false);

  const reload = useCallback(async () => {
    if (busy.current) return;

    busy.current = true;

    try {
      const response = await fetch("/api/admin/messages", {
        cache: "no-store",
      });

      if (response.status === 401) {
        window.location.reload();
        return;
      }

      if (!response.ok) {
        throw new Error("load-failed");
      }

      const data = (await response.json()) as {
        messages: ChatMessage[];
        herClearedAt?: string | null;
      };

      setMessages(data.messages);
      setHerClearedAt(data.herClearedAt ?? null);
      setError("");
    } catch {
      setError("Couldn’t load messages. Check your connection and try again.");
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    void reload();

    const refresh = () => {
      if (document.visibilityState === "visible") {
        void reload();
      }
    };

    const timer = window.setInterval(refresh, pollMs);

    document.addEventListener("visibilitychange", refresh);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [reload, pollMs]);

  return {
    messages,
    error,
    reload,
    setMessages,
    herClearedAt,
    setHerClearedAt,
  };
}

/* The list is always oldest first, so "later" means "further along the list". */

export const fromHer = (messages: readonly ChatMessage[]) =>
  messages.filter((message) => message.sender === "her");

export const unreadCount = (messages: readonly ChatMessage[]) =>
  messages.filter(
    (message) => message.sender === "her" && !message.read_at
  ).length;

/** Her messages sent after your last reply. */
export function pendingReplies(messages: readonly ChatMessage[]) {
  const lastReply = messages
    .map((message) => message.sender)
    .lastIndexOf("admin");

  return messages.filter(
    (message, index) =>
      message.sender === "her" && index > lastReply
  ).length;
}

/**
 * IDs of her messages that have an actual admin reply.
 * Uses reply_to_id instead of assuming every earlier message was answered.
 */
export function repliedIds(messages: readonly ChatMessage[]) {
  const ids = new Set<string>();

  for (const message of messages) {
    if (message.sender === "admin" && message.reply_to_id) {
      ids.add(message.reply_to_id);
    }
  }

  return ids;
}

export function latestFromHer(messages: readonly ChatMessage[]) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].sender === "her") {
      return messages[index];
    }
  }

  return null;
}

/* Times are shown in the time zone of the device you are using. */

export function formatStamp(iso: string) {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return "";

  const sameYear = date.getFullYear() === new Date().getFullYear();

  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export const formatTime = (iso: string) => {
  const date = new Date(iso);

  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en", {
        hour: "numeric",
        minute: "2-digit",
      }).format(date);
};

export function dayLabel(iso: string) {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return "";

  const today = new Date();
  const yesterday = new Date();

  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";

  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(date.getFullYear() === today.getFullYear()
      ? {}
      : { year: "numeric" }),
  }).format(date);
}
