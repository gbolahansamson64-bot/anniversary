
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AdminNotification = {
  id: string;
  type:
    | "message"
    | "answer"
    | "surprise_viewed"
    | "letter_opened"
    | "bucket_completed";
  title: string;
  ref_table: string | null;
  ref_id: string | null;
  read_at: string | null;
  created_at: string;
};

type NotificationsResponse = {
  notifications?: AdminNotification[];
  message?: string;
};

export function useAdminNotifications(pollMs = 8000) {
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);

  const busy = useRef(false);

  const refresh = useCallback(async (showLoading = false) => {
    if (busy.current) return;

    busy.current = true;

    if (showLoading) setLoading(true);

    try {
      const response = await fetch("/api/admin/notifications", {
        method: "GET",
        cache: "no-store",
      });

      if (response.status === 401) {
        window.location.reload();
        return;
      }

      const result =
        (await response.json()) as NotificationsResponse;

      if (!response.ok) {
        throw new Error(
          result.message || "Could not load notifications."
        );
      }

      setNotifications(result.notifications ?? []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load notifications."
      );
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  const markAsRead = useCallback(async (id: string) => {
    setUpdating(true);

    try {
      const response = await fetch("/api/admin/notifications", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id }),
      });

      if (response.status === 401) {
        window.location.reload();
        return false;
      }

      const result =
        (await response.json()) as NotificationsResponse;

      if (!response.ok) {
        throw new Error(
          result.message || "Could not update notification."
        );
      }

      await refresh();
      return true;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update notification."
      );
      return false;
    } finally {
      setUpdating(false);
    }
  }, [refresh]);

  const markAllAsRead = useCallback(async () => {
    setUpdating(true);

    try {
      const response = await fetch("/api/admin/notifications", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ all: true }),
      });

      if (response.status === 401) {
        window.location.reload();
        return false;
      }

      const result =
        (await response.json()) as NotificationsResponse;

      if (!response.ok) {
        throw new Error(
          result.message || "Could not update notifications."
        );
      }

      await refresh();
      return true;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update notifications."
      );
      return false;
    } finally {
      setUpdating(false);
    }
  }, [refresh]);

  useEffect(() => {
    void refresh(true);

    if (!pollMs) return;

    const poll = () => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    };

    const interval = window.setInterval(poll, pollMs);

    document.addEventListener("visibilitychange", poll);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [pollMs, refresh]);

  const unreadCount = notifications.filter(
    (notification) => !notification.read_at
  ).length;

  return {
    notifications,
    loading,
    error,
    updating,
    unreadCount,
    refresh,
    markAsRead,
    markAllAsRead,
  };
}
