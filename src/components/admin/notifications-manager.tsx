
"use client";

import {
  Bell,
  Check,
  Gift,
  ListChecks,
  Mail,
  MessageCircleHeart,
  MessageCircleQuestion,
  RefreshCw,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import {
  type AdminNotification,
  useAdminNotifications,
} from "./notifications-data";
import "./notifications.css";

const NOTIFICATION_ICONS: Record<
  AdminNotification["type"],
  LucideIcon
> = {
  message: MessageCircleHeart,
  answer: MessageCircleQuestion,
  surprise_viewed: Gift,
  letter_opened: Mail,
  bucket_completed: ListChecks,
};

function formatNotificationDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default function NotificationsManager() {
  const [filter, setFilter] = useState<"All" | "Unread">("All");

  const {
    notifications,
    loading,
    error,
    updating,
    unreadCount,
    refresh,
    markAsRead,
    markAllAsRead,
  } = useAdminNotifications();

  const visibleNotifications =
    filter === "Unread"
      ? notifications.filter((notification) => !notification.read_at)
      : notifications;

  return (
    <div className="ad-page adm-notifications">
      <header className="ad-pagehead">
        <span className="ad-icon ad-icon-lg">
          <Bell size={22} strokeWidth={1.7} aria-hidden />
        </span>

        <div>
          <h1>Notifications</h1>
          <p>
            Her messages, answers and everything she opens.
          </p>
        </div>

        <div className="ad-notification-actions">
          <button
            type="button"
            className="ad-btn ad-btn-ghost"
            onClick={() => void refresh(true)}
            disabled={loading || updating}
            aria-label="Refresh notifications"
          >
            <RefreshCw size={15} aria-hidden />
            Refresh
          </button>

          <button
            type="button"
            className="ad-btn"
            onClick={() => void markAllAsRead()}
            disabled={unreadCount === 0 || updating}
          >
            <Check size={15} aria-hidden />
            Mark all as read
          </button>
        </div>
      </header>

      <div
        className="ad-notification-summary"
        aria-live="polite"
      >
        <span>
          {notifications.length}{" "}
          {notifications.length === 1
            ? "notification"
            : "notifications"}
        </span>

        <span className="ad-notification-unread-count">
          {unreadCount} unread
        </span>
      </div>

      <div
        className="ad-tabs"
        role="tablist"
        aria-label="Notification filters"
      >
        {(["All", "Unread"] as const).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={filter === name}
            className={`ad-tab${filter === name ? " is-active" : ""}`}
            onClick={() => setFilter(name)}
          >
            {name}
            {name === "Unread" && unreadCount > 0 && (
              <span className="ad-notification-tab-count">
                {unreadCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {error && (
        <div className="ad-notification-error" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="ad-btn ad-btn-ghost"
            onClick={() => void refresh(true)}
            disabled={loading}
          >
            Try again
          </button>
        </div>
      )}

      <section
        className="ad-card ad-list ad-notification-list"
        aria-label="Notifications"
        aria-busy={loading || updating}
      >
        {loading ? (
          <div className="ad-notification-state">
            <span className="ad-notification-spinner" aria-hidden />
            <p>Loading notifications...</p>
          </div>
        ) : visibleNotifications.length === 0 ? (
          <div className="ad-empty">
            <span className="ad-empty-heart">
              <Bell size={26} aria-hidden />
            </span>

            <h2>
              {filter === "Unread"
                ? "You're all caught up"
                : "No notifications yet"}
            </h2>

            <p>
              {filter === "Unread"
                ? "There are no unread notifications right now."
                : "Her messages, answers and activities will appear here."}
            </p>
          </div>
        ) : (
          <div className="ad-notification-items" role="list">
            {visibleNotifications.map((notification) => {
              const Icon = NOTIFICATION_ICONS[notification.type];
              const unread = !notification.read_at;

              return (
                <article
                  key={notification.id}
                  className={`ad-notification-item${
                    unread ? " is-unread" : ""
                  }`}
                  role="listitem"
                >
                  <span className="ad-notification-icon">
                    <Icon size={19} strokeWidth={1.8} aria-hidden />
                  </span>

                  <div className="ad-notification-content">
                    <div className="ad-notification-title-row">
                      <h2>{notification.title}</h2>

                      {unread && (
                        <span
                          className="ad-notification-unread-dot"
                          aria-label="Unread"
                        />
                      )}
                    </div>

                    <time
                      className="ad-notification-time"
                      dateTime={notification.created_at}
                    >
                      {formatNotificationDate(
                        notification.created_at
                      )}
                    </time>
                  </div>

                  {unread && (
                    <button
                      type="button"
                      className="ad-notification-read"
                      onClick={() => void markAsRead(notification.id)}
                      disabled={updating}
                      aria-label={`Mark ${notification.title} as read`}
                      title="Mark as read"
                    >
                      <Check size={17} aria-hidden />
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
