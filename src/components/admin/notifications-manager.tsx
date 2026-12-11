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
import { useMemo, useState } from "react";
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

const NOTIFICATION_LABELS: Record<AdminNotification["type"], string> = {
  message: "Message",
  answer: "Answer",
  surprise_viewed: "Surprise",
  letter_opened: "Letter",
  bucket_completed: "Bucket list",
};

function dayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function formatDayLabel(date: Date) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (dayKey(date) === dayKey(today)) return "Today";
  if (dayKey(date) === dayKey(yesterday)) return "Yesterday";

  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatTimeOnly(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";

  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

type NotificationGroup = {
  key: string;
  label: string;
  items: AdminNotification[];
};

function groupByDay(items: AdminNotification[]): NotificationGroup[] {
  const groups: NotificationGroup[] = [];
  const index = new Map<string, NotificationGroup>();

  for (const item of items) {
    const date = new Date(item.created_at);
    const valid = !Number.isNaN(date.getTime());
    const key = valid ? dayKey(date) : "unknown";
    let group = index.get(key);

    if (!group) {
      group = {
        key,
        label: valid ? formatDayLabel(date) : "Earlier",
        items: [],
      };
      index.set(key, group);
      groups.push(group);
    }

    group.items.push(item);
  }

  return groups;
}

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

  const groups = useMemo(
    () => groupByDay(visibleNotifications),
    [visibleNotifications]
  );

  const todayCount = useMemo(() => {
    const today = dayKey(new Date());
    return notifications.filter((notification) => {
      const date = new Date(notification.created_at);
      return !Number.isNaN(date.getTime()) && dayKey(date) === today;
    }).length;
  }, [notifications]);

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

      </header>

      <div className="ad-notification-stats" aria-live="polite">
        <div className="ad-notification-stat">
          <strong>{notifications.length}</strong>
          <span>
            {notifications.length === 1 ? "Notification" : "Notifications"}
          </span>
        </div>

        <div className="ad-notification-stat is-accent">
          <strong>{unreadCount}</strong>
          <span>Unread</span>
        </div>

        <div className="ad-notification-stat">
          <strong>{todayCount}</strong>
          <span>Today</span>
        </div>
      </div>

      <div className="ad-notification-toolbar">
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
          <div className="ad-notification-groups">
            {groups.map((group) => (
              <section
                key={group.key}
                className="ad-notification-group"
                aria-label={group.label}
              >
                <h3 className="ad-notification-day">
                  <span>{group.label}</span>
                  <em>{group.items.length}</em>
                </h3>

                <div className="ad-notification-items" role="list">
                  {group.items.map((notification) => {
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

                          <span className="ad-notification-type">
                            {NOTIFICATION_LABELS[notification.type]}
                          </span>
                        </div>

                        <time
                          className="ad-notification-time"
                          dateTime={notification.created_at}
                          title={formatNotificationDate(
                            notification.created_at
                          )}
                        >
                          {formatTimeOnly(notification.created_at)}
                        </time>

                        <span className="ad-notification-action-slot">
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
                        </span>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}