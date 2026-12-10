
"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarHeart,
  Clock,
  Gift,
  Heart,
  ListChecks,
  Mail,
  MessageCircleHeart,
  MessageCircleQuestion,
  Reply,
  Send,
  Zap,
} from "lucide-react";
import { type ComponentType, useEffect, useState } from "react";
import {
  formatStamp,
  latestFromHer,
  pendingReplies,
  unreadCount,
  useAdminMessages,
} from "./messages-data";
import { useAdminNotifications } from "./notifications-data";
import ContentManager from "@/components/admin/content-manager";
import QuestionManager from "@/components/admin/question-manager";
import BucketListManager from "@/components/admin/bucket-list-manager";
import NotificationsManager from "@/components/admin/notifications-manager";
import "./admin-messages.css";

type Icon = ComponentType<{
  size?: number;
  strokeWidth?: number;
  "aria-hidden"?: boolean;
}>;

/** The six management sections. Shared by the sidebar, overview shortcuts and section pages. */
export const SECTIONS = [
  {
    slug: "messages",
    href: "/admin/messages",
    label: "Messages",
    blurb: "Read and reply to her",
    Icon: MessageCircleHeart,
  },
  {
    slug: "surprises",
    href: "/admin/surprises",
    label: "Daily Surprises",
    blurb: "Schedule little moments",
    Icon: Gift,
  },
  {
    slug: "letters",
    href: "/admin/letters",
    label: "Love Letters",
    blurb: "Write and publish letters",
    Icon: Mail,
  },
  {
    slug: "questions",
    href: "/admin/questions",
    label: "Questions",
    blurb: "Ask, then read her answers",
    Icon: MessageCircleQuestion,
  },
  {
    slug: "bucket-list",
    href: "/admin/bucket-list",
    label: "Bucket List",
    blurb: "Things we will do together",
    Icon: ListChecks,
  },
  {
    slug: "notifications",
    href: "/admin/notifications",
    label: "Notifications",
    blurb: "What she has seen and done",
    Icon: Bell,
  },
] as const satisfies readonly {
  slug: string;
  href: string;
  label: string;
  blurb: string;
  Icon: Icon;
}[];

type Slug = (typeof SECTIONS)[number]["slug"];

type Field = {
  name: string;
  label: string;
  kind: "text" | "textarea" | "datetime";
  placeholder?: string;
  optional?: boolean;
};

type SectionConfig = {
  title: string;
  intro: string;
  tabs: readonly string[];
  emptyTitle: string;
  emptyText: string;
  composer?: {
    title: string;
    fields: readonly Field[];
    actions: readonly string[];
    stage: number;
  };
};

const CONFIG: Record<Slug, SectionConfig> = {
  messages: {
    title: "Messages",
    intro: "Everything she sends you, and your replies, in one place.",
    tabs: ["All", "Unread", "Replied"],
    emptyTitle: "No messages yet",
    emptyText:
      "When she writes to you from Our Space, her messages will appear here.",
  },

  surprises: {
    title: "Daily Surprises",
    intro: "Write something sweet and choose exactly when she sees it.",
    tabs: ["All", "Drafts", "Scheduled", "Sent", "Viewed"],
    emptyTitle: "No surprises yet",
    emptyText: "Your drafts and scheduled surprises will be listed here.",
    composer: {
      title: "New surprise",
      stage: 6,
      actions: ["Save draft", "Schedule"],
      fields: [
        {
          name: "message",
          label: "Message",
          kind: "textarea",
          placeholder: "Write something she will smile atâ€¦",
        },
        {
          name: "when",
          label: "Show to her on",
          kind: "datetime",
        },
      ],
    },
  },

  letters: {
    title: "Love Letters",
    intro: "Letters you write now can wait for the right day.",
    tabs: ["All", "Drafts", "Scheduled", "Published"],
    emptyTitle: "No new letters yet",
    emptyText:
      "Letters already on her website stay exactly as they are. New ones you write will be listed here.",
    composer: {
      title: "New letter",
      stage: 6,
      actions: ["Save draft", "Schedule", "Publish now"],
      fields: [
        {
          name: "title",
          label: "Title",
          kind: "text",
          placeholder: "A title for this letter",
        },
        {
          name: "body",
          label: "Letter",
          kind: "textarea",
          placeholder: "My loveâ€¦",
        },
        {
          name: "when",
          label: "Publish on",
          kind: "datetime",
          optional: true,
        },
      ],
    },
  },

  questions: {
    title: "Questions",
    intro: "Ask something, then read what she answers.",
    tabs: ["All", "Unanswered", "Answered"],
    emptyTitle: "No questions yet",
    emptyText:
      "Questions you publish, and her answers, will be listed here.",
    composer: {
      title: "New question",
      stage: 7,
      actions: ["Publish question"],
      fields: [
        {
          name: "question",
          label: "Question",
          kind: "textarea",
          placeholder:
            "What is a moment from this year you would relive?",
        },
      ],
    },
  },

  "bucket-list": {
    title: "Bucket List",
    intro: "The things we promised ourselves we would do.",
    tabs: ["All", "Pending", "Completed"],
    emptyTitle: "Nothing on the list yet",
    emptyText:
      "Add your first shared experience and it will appear on her side too.",
    composer: {
      title: "New activity",
      stage: 7,
      actions: ["Add to list"],
      fields: [
        {
          name: "activity",
          label: "Activity",
          kind: "text",
          placeholder: "Watch the sunrise together",
        },
        {
          name: "note",
          label: "A note",
          kind: "textarea",
          placeholder: "Anything to remember about it",
          optional: true,
        },
      ],
    },
  },

  notifications: {
    title: "Notifications",
    intro: "Her messages, answers and everything she opens.",
    tabs: ["All", "Unread"],
    emptyTitle: "You are all caught up",
    emptyText:
      "New interactions from her will show up here with the time they happened.",
  },
};

const PENDING_STAGE: Record<Slug, number> = {
  messages: 5,
  surprises: 6,
  letters: 6,
  questions: 7,
  "bucket-list": 7,
  notifications: 8,
};

/* ───────────────────────── Overview ───────────────────────── */

const OVERVIEW_TILES = [
  {
    label: "New Messages",
    href: "/admin/messages",
    Icon: Mail,
    stage: 5,
    metric: "unread",
  },
  {
    label: "Pending Replies",
    href: "/admin/messages",
    Icon: Reply,
    stage: 5,
    metric: "pending",
  },
  {
    label: "Upcoming Surprises",
    href: "/admin/surprises",
    Icon: CalendarHeart,
    stage: 6,
    metric: null,
  },
  {
    label: "Interactions Today",
    href: "/admin/notifications",
    Icon: Heart,
    stage: 8,
    metric: null,
  },
] as const;

const QUICK_ACTIONS = [
  {
    label: "Write Daily Surprise",
    href: "/admin/surprises",
    Icon: Gift,
  },
  {
    label: "Create Love Letter",
    href: "/admin/letters",
    Icon: Mail,
  },
  {
    label: "Ask a Question",
    href: "/admin/questions",
    Icon: MessageCircleQuestion,
  },
  {
    label: "Add Bucket List Item",
    href: "/admin/bucket-list",
    Icon: ListChecks,
  },
  {
    label: "Check Notifications",
    href: "/admin/notifications",
    Icon: Bell,
  },
] as const;

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatActivityStamp(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Time unavailable";
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function OverviewView() {
  const [hello, setHello] = useState("Hello");

  useEffect(() => {
    setHello(greeting(new Date().getHours()));
  }, []);

  const { messages, error } = useAdminMessages(15000);

  const {
    notifications,
    loading: notificationsLoading,
    error: notificationsError,
  } = useAdminNotifications(8000);

  const counts = {
    unread: messages ? unreadCount(messages) : null,
    pending: messages ? pendingReplies(messages) : null,
  };

  const latest = messages ? latestFromHer(messages) : null;

  const [surpriseItems, setSurpriseItems] = useState<
    {
      id: string;
      body: string;
      status: string;
      publish_at: string | null;
    }[] | null
  >(null);

  useEffect(() => {
    let alive = true;

    const load = async () => {
      try {
        const response = await fetch("/api/admin/surprises", {
          cache: "no-store",
        });

        if (!response.ok) return;

        const data = await response.json();

        if (alive) {
          setSurpriseItems(data.surprises ?? []);
        }
      } catch {
        // Overview remains usable if this summary is unavailable.
      }
    };

    void load();

    const timer = window.setInterval(() => void load(), 30_000);

    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const interactionsToday = notifications.filter((notification) => {
    const timestamp = Date.parse(notification.created_at);

    return (
      Number.isFinite(timestamp) &&
      timestamp >= startOfToday.getTime() &&
      timestamp <= now.getTime()
    );
  }).length;

  const recentActivity = notifications.slice(0, 5);

  const upcomingSurprises =
    surpriseItems?.filter(
      (item) =>
        item.status === "scheduled" &&
        item.publish_at &&
        Date.parse(item.publish_at) > now.getTime(),
    ) ?? [];

  const todaySurprise = surpriseItems?.find(
    (item) =>
      item.status === "scheduled" &&
      item.publish_at &&
      new Date(item.publish_at).toDateString() === now.toDateString(),
  );

  return (
    <div className="ad-page">
      <header className="ad-hero">
        <h1>
          {hello}, Admin{" "}
          <Heart
            size={30}
            fill="currentColor"
            aria-hidden
            className="ad-hero-heart"
          />
        </h1>
        <p>Manage your little world together.</p>
      </header>

      <section aria-label="At a glance" className="ad-tiles">
        {OVERVIEW_TILES.map(({ label, href, Icon, stage, metric }) => {
          const value = metric
            ? counts[metric]
            : label === "Upcoming Surprises"
              ? surpriseItems === null
                ? null
                : upcomingSurprises.length
              : label === "Interactions Today"
                ? notificationsLoading || notificationsError
                  ? null
                  : interactionsToday
                : null;

          return (
            <article key={label} className="ad-card ad-tile">
              <span className="ad-tile-icon">
                <Icon size={34} strokeWidth={1.5} aria-hidden />
              </span>

              <div className="ad-tile-main">
                <strong
                  className="ad-tile-value"
                  aria-label={
                    value === null ? "No data yet" : String(value)
                  }
                >
                  {value === null ? "—" : value}
                </strong>
                <span className="ad-tile-label">{label}</span>
              </div>

              <Link href={href} className="ad-link">
                View <ArrowRight size={14} aria-hidden />
              </Link>

              {!metric &&
                label !== "Upcoming Surprises" &&
                label !== "Interactions Today" && (
                  <span className="ad-chip">Live in Stage {stage}</span>
                )}
            </article>
          );
        })}
      </section>

      <div className="ad-two">
        <section
          className="ad-card ad-panel"
          aria-labelledby="ad-latest"
        >
          <div className="ad-cardhead">
            <h2 id="ad-latest">
              <Heart size={20} fill="currentColor" aria-hidden /> Latest
              Message
            </h2>
            <Link href="/admin/messages" className="ad-link">
              View All <ArrowRight size={14} aria-hidden />
            </Link>
          </div>

          {latest ? (
            <div className="ad-inset">
              <p className="adm-latest-body">{latest.body}</p>
              <span className="ad-muted">
                {formatStamp(latest.created_at)}
                {!latest.read_at && " · New"}
              </span>
              <Link
                href="/admin/messages"
                className="ad-btn ad-btn-end"
              >
                <Reply size={15} aria-hidden /> Reply
              </Link>
            </div>
          ) : (
            <div className="ad-inset ad-inset-empty">
              <p className="ad-muted">
                {messages === null
                  ? error
                    ? "Couldn’t load messages right now."
                    : "Loading…"
                  : "No messages yet. When she writes from Our Space, her latest message will appear here."}
              </p>
            </div>
          )}
        </section>

        <section
          className="ad-card ad-panel"
          aria-labelledby="ad-today"
        >
          <div className="ad-cardhead">
            <h2 id="ad-today">
              <Gift size={20} aria-hidden /> Today&rsquo;s Surprise
            </h2>
            <Link href="/admin/surprises" className="ad-link">
              View All <ArrowRight size={14} aria-hidden />
            </Link>
          </div>

          <div className="ad-surprise">
            {todaySurprise ? (
              <>
                <p className="ad-script">{todaySurprise.body}</p>
                <span className="ad-chip">
                  {todaySurprise.publish_at
                    ? new Intl.DateTimeFormat(undefined, {
                        timeStyle: "short",
                      }).format(new Date(todaySurprise.publish_at))
                    : "Scheduled for today"}
                </span>
              </>
            ) : (
              <p className="ad-script">
                {surpriseItems === null
                  ? "Loading your surprises…"
                  : "Nothing scheduled for today…"}
              </p>
            )}
          </div>
        </section>
      </div>

      <div className="ad-two ad-two-even">
        <section
          className="ad-card ad-panel"
          aria-labelledby="ad-quick"
        >
          <div className="ad-cardhead">
            <h2 id="ad-quick">
              <Zap size={20} aria-hidden /> Quick Actions
            </h2>
          </div>

          <div className="ad-quick">
            {QUICK_ACTIONS.map(({ label, href, Icon }) => (
              <Link
                key={label}
                href={href}
                className="ad-quick-item"
              >
                <Icon size={22} strokeWidth={1.6} aria-hidden />
                <span>{label}</span>
                <ArrowRight
                  size={14}
                  aria-hidden
                  className="ad-quick-arrow"
                />
              </Link>
            ))}
          </div>
        </section>

        <section
          className="ad-card ad-panel"
          aria-labelledby="ad-recent"
        >
          <div className="ad-cardhead">
            <h2 id="ad-recent">
              <Clock size={20} aria-hidden /> Recent Activity
            </h2>
            <Link href="/admin/notifications" className="ad-link">
              View All <ArrowRight size={14} aria-hidden />
            </Link>
          </div>

          {notificationsLoading ? (
            <div className="ad-activity-empty">
              <p className="ad-muted">Loading recent activity…</p>
            </div>
          ) : notificationsError ? (
            <div className="ad-activity-empty">
              <p className="ad-muted">
                Couldn’t load recent activity right now.
              </p>
            </div>
          ) : recentActivity.length > 0 ? (
            <div className="ad-activity-list">
              {recentActivity.map((notification) => (
                <div
                  className="ad-activity-item"
                  key={notification.id}
                >
                  <span
                    className={`ad-activity-dot${
                      notification.read_at ? "" : " is-unread"
                    }`}
                    aria-hidden
                  />

                  <div className="ad-activity-content">
                    <p>{notification.title}</p>
                    <time dateTime={notification.created_at}>
                      {formatActivityStamp(notification.created_at)}
                    </time>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="ad-activity-empty">
              <span className="ad-dot" aria-hidden />
              <p className="ad-muted">
                Her messages, answers and everything she opens will be
                listed here.
              </p>
            </div>
          )}
        </section>
      </div>

      <aside className="ad-quote" aria-label="Our Space">
        <p className="ad-script">
          Our space&hellip; where our love grows, one day at a time.
        </p>
      </aside>
    </div>
  );
}

/* ─────────────────────── Section pages ─────────────────────── */

export function SectionView({ slug }: { slug: Slug }) {
  const config = CONFIG[slug];
  const meta = SECTIONS.find((section) => section.slug === slug)!;
  const [tab, setTab] = useState(config.tabs[0]);
  const Icon = meta.Icon;
  const stage = PENDING_STAGE[slug];

  // Stage 6: Daily Surprises and Love Letters.
  if (slug === "surprises" || slug === "letters") {
    return <ContentManager kind={slug} />;
  }

  // Stage 7: Questions manager.
  if (slug === "questions") {
    return <QuestionManager />;
  }

  // Stage 7: Bucket List manager.
  if (slug === "bucket-list") {
    return <BucketListManager />;
  }

  // Stage 8: Notifications manager.
  if (slug === "notifications") {
    return <NotificationsManager />;
  }

  return (
    <div className="ad-page">
      <header className="ad-pagehead">
        <span className="ad-icon ad-icon-lg">
          <Icon size={22} strokeWidth={1.7} aria-hidden />
        </span>

        <div>
          <h1>{config.title}</h1>
          <p>{config.intro}</p>
        </div>
      </header>

      <div
        className="ad-tabs"
        role="tablist"
        aria-label={`${config.title} filters`}
      >
        {config.tabs.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            className={`ad-tab${tab === name ? " is-active" : ""}`}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>

      <div
        className={`ad-grid${
          config.composer || slug === "messages" ? " has-side" : ""
        }`}
      >
        <section
          className="ad-card ad-list"
          aria-label={`${config.title} list`}
        >
          <div className="ad-empty">
            <span className="ad-empty-heart">
              <Heart size={26} fill="currentColor" aria-hidden />
            </span>
            <h2>{config.emptyTitle}</h2>
            <p>{config.emptyText}</p>
            <span className="ad-chip">Connects in Stage {stage}</span>
          </div>
        </section>

        {slug === "messages" && (
          <section
            className="ad-card ad-thread"
            aria-label="Conversation"
          >
            <div className="ad-thread-body">
              <p className="ad-muted">
                Select a conversation to read it here.
              </p>
            </div>

            <div className="ad-reply">
              <input
                type="text"
                placeholder="Write a reply…"
                disabled
                aria-label="Reply"
              />
              <button
                type="button"
                className="ad-send"
                disabled
                aria-label="Send reply"
              >
                <Send size={16} aria-hidden />
              </button>
            </div>
          </section>
        )}

        {config.composer && (
          <form
            className="ad-card ad-composer"
            onSubmit={(event) => event.preventDefault()}
            aria-label={config.composer.title}
          >
            <h2 className="ad-h2">{config.composer.title}</h2>

            {config.composer.fields.map((field) => (
              <label key={field.name} className="ad-field">
                <span>
                  {field.label}
                  {field.optional && <em> (optional)</em>}
                </span>

                {field.kind === "textarea" ? (
                  <textarea
                    name={field.name}
                    rows={5}
                    placeholder={field.placeholder}
                    disabled
                  />
                ) : (
                  <input
                    name={field.name}
                    type={
                      field.kind === "datetime"
                        ? "datetime-local"
                        : "text"
                    }
                    placeholder={field.placeholder}
                    disabled
                  />
                )}
              </label>
            ))}

            <div className="ad-actions">
              {config.composer.actions.map((label, index) => (
                <button
                  key={label}
                  type="submit"
                  className={`ad-btn${
                    index === 0 &&
                    config.composer!.actions.length > 1
                      ? " ad-btn-ghost"
                      : ""
                  }`}
                  disabled
                >
                  {label}
                </button>
              ))}
            </div>

            <p className="ad-note">
              Saving switches on in Stage {config.composer.stage}.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
