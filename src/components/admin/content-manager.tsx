"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarClock, Check, Clock3, Edit3, Eye, Gift, Heart, LoaderCircle, Mail, Plus, Save, Send, X } from "lucide-react";
import "./content-manager.css";

type Surprise = {
  id: string;
  body: string;
  status: "draft" | "scheduled" | "cancelled";
  publish_at: string | null;
  viewed_at: string | null;
  created_at: string;
  updated_at: string;
};

type Letter = {
  id: string;
  title: string;
  body: string;
  status: "draft" | "scheduled" | "published";
  publish_at: string | null;
  opened_at: string | null;
  created_at: string;
  updated_at: string;
  has_reacted?: boolean;
  is_hearted?: boolean;
};

type Kind = "surprises" | "letters";

const dateLabel = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "Not scheduled";

function localInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function toIso(value: string) {
  return new Date(value).toISOString();
}

function matchesTab(
  item: Surprise | Letter,
  tab: string,
  isSurprise: boolean
): boolean {
  const now = Date.now();

  if (isSurprise) {
    const surprise = item as Surprise;

    const live =
      surprise.status === "scheduled" &&
      Boolean(surprise.publish_at && Date.parse(surprise.publish_at) <= now);

    if (tab === "Drafts") return surprise.status === "draft";
    if (tab === "Scheduled") return surprise.status === "scheduled" && !live;
    if (tab === "Sent") return live;
    if (tab === "Viewed") return Boolean(surprise.viewed_at);

    return true;
  }

  const letter = item as Letter;

  const live =
    letter.status === "published" ||
    (letter.status === "scheduled" &&
      Boolean(letter.publish_at && Date.parse(letter.publish_at) <= now));

  if (tab === "Drafts") return letter.status === "draft";
  if (tab === "Scheduled") return letter.status === "scheduled" && !live;
  if (tab === "Published") return live;

  return true;
}

export default function ContentManager({ kind }: { kind: Kind }) {
  const isSurprise = kind === "surprises";
  const endpoint = `/api/admin/${kind}`;

  const [items, setItems] = useState<(Surprise | Letter)[]>([]);
  const [tab, setTab] = useState("All");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");

    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load content.");
      }

      setItems(isSurprise ? data.surprises ?? [] : data.letters ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load content."
      );
    } finally {
      setLoading(false);
    }
  }, [endpoint, isSurprise]);

  useEffect(() => {
    void load();

    const timer = window.setInterval(() => void load(true), 15_000);
    return () => window.clearInterval(timer);
  }, [load]);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setBody("");
    setWhen("");
    setComposerOpen(false);
  }

  function startNew() {
    setError("");
    setNotice("");
    setEditingId(null);
    setTitle("");
    setBody("");
    setWhen("");
    setComposerOpen(true);
  }

  function startEdit(item: Surprise | Letter) {
    setError("");
    setNotice("");
    setEditingId(item.id);
    setBody(item.body);
    setWhen(localInput(item.publish_at));
    setTitle("title" in item ? item.title : "");
    setComposerOpen(true);
  }

  async function save(action: "draft" | "schedule" | "publish") {
    setError("");
    setNotice("");

    if (!body.trim()) {
      setError("Please write the content first.");
      return;
    }

    if (!isSurprise && !title.trim()) {
      setError("Please add a title for this letter.");
      return;
    }

    if (
      action === "schedule" &&
      (!when ||
        !Number.isFinite(Date.parse(when)) ||
        Date.parse(when) <= Date.now())
    ) {
      setError("Choose a future date and time.");
      return;
    }

    const status =
      action === "draft"
        ? "draft"
        : action === "schedule"
          ? "scheduled"
          : "published";

    const payload: Record<string, unknown> = {
      body: body.trim(),
      status,
    };

    if (!isSurprise) payload.title = title.trim();
    if (action === "schedule") payload.publish_at = toIso(when);
    if (editingId) payload.id = editingId;

    setSaving(true);

    try {
      const response = await fetch(endpoint, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not save.");
      }

      setNotice(
        action === "draft"
          ? "Draft saved."
          : action === "schedule"
            ? "Scheduled successfully."
            : "Published successfully."
      );

      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(
    item: Surprise | Letter,
    status: "draft" | "scheduled" | "cancelled" | "published"
  ) {
    if (status === "scheduled") {
      startEdit(item);
      setNotice("Choose a new future date and time, then select Schedule.");
      return;
    }

    const prompt =
      status === "cancelled"
        ? "Cancel this scheduled surprise? She will no longer be able to open it."
        : status === "published"
          ? "Publish this letter now? It will become visible to her immediately."
          : "Move this item back to drafts? It will no longer be visible to her.";

    if (!window.confirm(prompt)) return;

    setError("");
    setNotice("");
    setSaving(true);

    try {
      const response = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, status }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update item.");
      }

      setNotice(
        status === "cancelled"
          ? "Surprise cancelled."
          : status === "published"
            ? "Letter published."
            : "Moved to drafts."
      );

      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update item."
      );
    } finally {
      setSaving(false);
    }
  }

  const visibleItems = useMemo(
    () => items.filter((item) => matchesTab(item, tab, isSurprise)),
    [items, isSurprise, tab]
  );

  const tabs = isSurprise
    ? ["All", "Drafts", "Scheduled", "Sent", "Viewed"]
    : ["All", "Drafts", "Scheduled", "Published"];

  const tabCounts = Object.fromEntries(
    tabs.map((name) => [
      name,
      items.filter((item) => matchesTab(item, name, isSurprise)).length,
    ])
  ) as Record<string, number>;

  const lastTab = isSurprise ? "Viewed" : "Published";

  function statusLabel(item: Surprise | Letter) {
    if (item.status === "cancelled") return "Cancelled";
    if (item.status === "draft") return "Draft";

    if (
      item.status === "scheduled" &&
      item.publish_at &&
      Date.parse(item.publish_at) <= Date.now()
    ) {
      return isSurprise ? "Available" : "Published";
    }

    return item.status === "scheduled" ? "Scheduled" : "Published";
  }

  function interactionAt(item: Surprise | Letter) {
    return isSurprise
      ? (item as Surprise).viewed_at
      : (item as Letter).opened_at;
  }

  function reactionLabel(letter: Letter) {
    if (!letter.has_reacted) return "No reaction yet";
    return letter.is_hearted ? "Hearted" : "Unhearted";
  }

  return (
    <div className="ad-page cm-page">
      <header className="ad-pagehead">
        <span className="ad-icon ad-icon-lg">
          {isSurprise ? <Gift size={22} /> : <Mail size={22} />}
        </span>

        <div>
          <h1>{isSurprise ? "Daily Surprises" : "Love Letters"}</h1>
          <p>
            {isSurprise
              ? "Write something sweet and choose exactly when she sees it."
              : "Letters you write now can wait for the right day."}
          </p>
        </div>

      </header>

      {notice && (
        <p className="cm-notice" role="status">
          <Check size={15} />
          {notice}
        </p>
      )}

      {error && (
        <p className="cm-error" role="alert">
          {error}
        </p>
      )}

      <div className="cm-stats">
        <div className="cm-stat">
          <span>{isSurprise ? "Total surprises" : "Total letters"}</span>
          <strong>{items.length}</strong>
        </div>

        <div className="cm-stat is-scheduled">
          <span>Scheduled</span>
          <strong>{tabCounts.Scheduled ?? 0}</strong>
        </div>

        <div className="cm-stat is-accent">
          <span>{lastTab}</span>
          <strong>{tabCounts[lastTab] ?? 0}</strong>
        </div>
      </div>

      <div className="cm-toolbar">
        <div
          className="ad-tabs"
          role="tablist"
          aria-label={`${isSurprise ? "Surprises" : "Letters"} filters`}
        >
          {tabs.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              className={`ad-tab${tab === name ? " is-active" : ""}`}
              onClick={() => setTab(name)}
            >
              {name}
              <span className="cm-tab-count">{tabCounts[name] ?? 0}</span>
            </button>
          ))}
        </div>

        <button className="ad-btn cm-new" type="button" onClick={startNew}>
          <Plus size={16} />
          {isSurprise ? "New surprise" : "New letter"}
        </button>
      </div>

      {composerOpen && (
        <form
          className="ad-card ad-composer cm-composer"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void save("draft");
          }}
        >
          <div className="cm-composer-head">
            <h2 className="ad-h2">
              {editingId ? "Edit" : "Create"}{" "}
              {isSurprise ? "surprise" : "love letter"}
            </h2>

            <button
              type="button"
              className="cm-close"
              onClick={resetForm}
              aria-label="Close editor"
            >
              <X size={18} />
            </button>
          </div>

          <div className="cm-composer-grid">
            <div className="cm-composer-write">
              {!isSurprise && (
                <label className="ad-field">
                  <span>Title</span>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    maxLength={200}
                    placeholder="A title for this letter"
                    required
                  />
                </label>
              )}

              <label className="ad-field">
                <span>{isSurprise ? "Your message" : "Your letter"}</span>
                <textarea
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  rows={isSurprise ? 6 : 11}
                  maxLength={isSurprise ? 2000 : 20000}
                  placeholder={
                    isSurprise
                      ? "Write something she will smile at…"
                      : "My love…"
                  }
                  required
                />
              </label>

            </div>

            <aside className="cm-composer-side">
              <label className="ad-field">
                <span>
                  Publish date and time{" "}
                  <em>(your local time; only needed when scheduling)</em>
                </span>
                <input
                  type="datetime-local"
                  value={when}
                  onChange={(event) => setWhen(event.target.value)}
                />
              </label>

              <div className="cm-form-actions">
                <button
                  type="submit"
                  className="ad-btn ad-btn-ghost"
                  disabled={saving}
                >
                  <Save size={15} />
                  Save draft
                </button>

                <button
                  type="button"
                  className="ad-btn"
                  disabled={saving}
                  onClick={() => void save("schedule")}
                >
                  <CalendarClock size={15} />
                  Schedule
                </button>

                {!isSurprise && (
                  <button
                    type="button"
                    className="ad-btn cm-publish"
                    disabled={saving}
                    onClick={() => void save("publish")}
                  >
                    <Send size={15} />
                    Publish now
                  </button>
                )}
              </div>


              <p className="cm-helper">
                {isSurprise
                  ? "Surprises only appear in her space after their scheduled time."
                  : "Drafts and future letters stay private until publication."}
              </p>
            </aside>
          </div>
        </form>
      )}

      <section
        className="cm-list"
        aria-label={isSurprise ? "Your surprises" : "Your love letters"}
      >
        {loading ? (
          <div className="ad-card cm-empty">
            <LoaderCircle className="cm-spin" size={23} />
            <p>Loading {isSurprise ? "surprises" : "letters"}…</p>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="ad-card cm-empty">
            <span className="ad-empty-heart">
              <Heart size={25} fill="currentColor" />
            </span>

            <h2>
              {isSurprise ? "No surprises here yet" : "No letters here yet"}
            </h2>

            <p>
              {isSurprise
                ? "Create a little moment for her, or save something for the perfect day."
                : "Your original love notes stay safe. New letters you create will appear here."}
            </p>

            <button
              className="ad-btn ad-btn-ghost"
              type="button"
              onClick={startNew}
            >
              <Plus size={15} />
              Create your first {isSurprise ? "surprise" : "letter"}
            </button>
          </div>
        ) : (
          visibleItems.map((item) => {
            const letter = !isSurprise ? (item as Letter) : null;

            return (
              <article className="ad-card cm-item" key={item.id}>
                <div className="cm-item-top">
                  <span className={`cm-status cm-status-${item.status}`}>
                    {statusLabel(item)}
                  </span>

                  <span className="cm-date">
                    {item.publish_at
                      ? dateLabel(item.publish_at)
                      : `Created ${dateLabel(item.created_at)}`}
                  </span>
                </div>

                {!isSurprise && <h2>{letter?.title}</h2>}

                <p className="cm-preview">{item.body}</p>

                <div className="cm-item-bottom">
                  <div className="cm-meta">
                  <span className="cm-view-state">
                    {interactionAt(item) ? (
                      <>
                        <Eye size={14} />
                        {isSurprise ? "Viewed" : "Opened"}{" "}
                        {dateLabel(interactionAt(item))}
                      </>
                    ) : (
                      <>
                        <Clock3 size={14} />
                        {item.status === "draft"
                          ? "Not published"
                          : item.status === "cancelled"
                            ? "Cancelled"
                            : "Not opened yet"}
                      </>
                    )}
                  </span>

                  {letter && (
                    <div
                      className={`cm-reaction-state ${
                        !letter.has_reacted
                          ? "cm-reaction-none"
                          : letter.is_hearted
                            ? "cm-reaction-hearted"
                            : "cm-reaction-unhearted"
                      }`}
                      aria-label={`Her reaction: ${reactionLabel(letter)}`}
                    >
                      <Heart
                        size={15}
                        fill={
                          letter.has_reacted && letter.is_hearted
                            ? "currentColor"
                            : "none"
                        }
                      />
                      <span>{reactionLabel(letter)}</span>
                    </div>
                  )}
                  </div>

                  <div className="cm-item-actions">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      disabled={saving}
                    >
                      <Edit3 size={14} />
                      Edit
                    </button>

                    {isSurprise &&
                      item.status === "scheduled" &&
                      !(item.publish_at &&
                        Date.parse(item.publish_at) <= Date.now()) && (
                        <button
                          type="button"
                          className="cm-danger"
                          onClick={() =>
                            void updateStatus(item, "cancelled")
                          }
                          disabled={saving}
                        >
                          <X size={14} />
                          Cancel
                        </button>
                      )}

                    {!isSurprise && item.status === "draft" && (
                      <button
                        type="button"
                        onClick={() =>
                          void updateStatus(item, "published")
                        }
                        disabled={saving}
                      >
                        <Send size={14} />
                        Publish now
                      </button>
                    )}
                  </div>
                </div>

              </article>
            );
          })
        )}
      </section>

      {saving && (
        <p className="cm-saving">
          <LoaderCircle size={14} className="cm-spin" />
          Saving…
        </p>
      )}
    </div>
  );
}