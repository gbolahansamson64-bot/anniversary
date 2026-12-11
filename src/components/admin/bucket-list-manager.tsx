"use client";

import "./bucket-list-manager.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Circle,
  Clock,
  Edit3,
  Heart,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";

type BucketItem = {
  id: string;
  title: string;
  note: string | null;
  completed: boolean;
  completed_at: string | null;
  completed_by: "admin" | "her" | null;
  created_at: string;
  updated_at: string;
};

type Filter = "All" | "Pending" | "Completed";

export default function BucketListManager() {
  const [items, setItems] = useState<BucketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [filter, setFilter] = useState<Filter>("All");

  const [newTitle, setNewTitle] = useState("");
  const [newNote, setNewNote] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingNote, setEditingNote] = useState("");

  const loadItems = useCallback(async (showError = true) => {
    if (showError) {
      setError("");
    }

    try {
      const response = await fetch("/api/admin/bucket-list", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load bucket list.");
      }

      setItems(data.items ?? []);
    } catch (err) {
      if (showError) {
        setError(
          err instanceof Error ? err.message : "Could not load bucket list."
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();

    const timer = window.setInterval(() => {
      void loadItems(false);
    }, 15000);

    return () => window.clearInterval(timer);
  }, [loadItems]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filter === "Pending") return !item.completed;
      if (filter === "Completed") return item.completed;
      return true;
    });
  }, [items, filter]);

  const completedCount = items.filter((item) => item.completed).length;
  const pendingCount = items.length - completedCount;
  const progress =
    items.length === 0 ? 0 : Math.round((completedCount / items.length) * 100);

  async function createItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const title = newTitle.trim();
    const note = newNote.trim();

    if (!title) {
      setError("Enter an activity title before saving.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/bucket-list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          note,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not create activity.");
      }

      setNewTitle("");
      setNewNote("");
      setSuccess("New bucket-list activity added successfully.");

      await loadItems(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create activity."
      );
    } finally {
      setSaving(false);
    }
  }

  function startEditing(item: BucketItem) {
    setEditingId(item.id);
    setEditingTitle(item.title);
    setEditingNote(item.note ?? "");
    setError("");
    setSuccess("");
  }

  function cancelEditing() {
    setEditingId(null);
    setEditingTitle("");
    setEditingNote("");
  }

  async function saveEdit(item: BucketItem) {
    const title = editingTitle.trim();
    const note = editingNote.trim();

    if (!title) {
      setError("An activity title cannot be empty.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/bucket-list", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          title,
          note,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update activity.");
      }

      cancelEditing();
      setSuccess("Activity updated successfully.");

      await loadItems(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update activity."
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleCompletion(item: BucketItem) {
    const nextCompleted = !item.completed;

    const confirmed = window.confirm(
      nextCompleted
        ? "Mark this activity as completed by you?"
        : "Move this activity back to pending?"
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/bucket-list", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          completed: nextCompleted,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update completion status.");
      }

      setSuccess(
        nextCompleted
          ? "Activity marked as completed by you."
          : "Activity moved back to pending."
      );

      await loadItems(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update completion status."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteItem(item: BucketItem) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${item.title}"? This cannot be undone.`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/bucket-list", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not delete activity.");
      }

      if (editingId === item.id) {
        cancelEditing();
      }

      setSuccess("Activity deleted successfully.");

      await loadItems(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete activity."
      );
    } finally {
      setSaving(false);
    }
  }

  function formatDate(value: string | null) {
    if (!value) return "Date unavailable";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Date unavailable";

    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  }

  return (
    <div className="ad-page ab-page">
      <header className="ad-pagehead">
        <span className="ad-icon ad-icon-lg">
          <Heart size={22} strokeWidth={1.7} aria-hidden />
        </span>

        <div>
          <h1>Bucket List</h1>
          <p>Keep track of the things we want to experience together.</p>
        </div>

      </header>

      <div className="ab-summary">
        <div className="ad-card ab-stat">
          <span>Total activities</span>
          <strong>{items.length}</strong>
        </div>

        <div className="ad-card ab-stat is-pending">
          <span>Pending</span>
          <strong>{pendingCount}</strong>
        </div>

        <div className="ad-card ab-stat is-done">
          <span>Completed</span>
          <strong>{completedCount}</strong>
        </div>
      </div>

      {error && (
        <p className="ab-alert ab-error" role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className="ab-alert ab-success" role="status">
          {success}
        </p>
      )}

      <div className="ab-layout">
        <section className="ad-card ab-list">
          <div className="ab-list-heading">
            <div>
              <h2>Our activities</h2>
              <p>See what we have planned and what we have accomplished.</p>
            </div>

            <button
              type="button"
              className="ad-btn ad-btn-ghost ab-refresh"
              onClick={() => void loadItems()}
              disabled={loading || saving}
            >
              <RefreshCw size={15} aria-hidden />
              Refresh
            </button>
          </div>

          <div
            className="ab-progress"
            role="progressbar"
            aria-label="Bucket list progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div className="ab-progress-meta">
              <span>
                {completedCount} of {items.length} done
              </span>
              <strong>{progress}%</strong>
            </div>
            <div className="ab-progress-track">
              <span style={{ width: `${progress}%` }} />
            </div>
          </div>

          <div
            className="ad-tabs ab-tabs"
            role="tablist"
            aria-label="Bucket list filters"
          >
            {(["All", "Pending", "Completed"] as Filter[]).map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={filter === name}
                className={`ad-tab${filter === name ? " is-active" : ""}`}
                onClick={() => setFilter(name)}
              >
                {name}
                <span className="ab-tab-count">
                  {name === "All"
                    ? items.length
                    : name === "Pending"
                      ? pendingCount
                      : completedCount}
                </span>
              </button>
            ))}
          </div>

          {loading ? (
            <div className="ab-state">
              <Loader2 size={22} className="ab-spin" aria-hidden />
              <p>Loading your bucket list…</p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="ab-state">
              <Heart size={26} aria-hidden />
              <h3>No activities here yet</h3>
              <p>
                {filter === "All"
                  ? "Add your first activity using the form."
                  : `There are no ${filter.toLowerCase()} activities right now.`}
              </p>
            </div>
          ) : (
            <div className="ab-items">
              {filteredItems.map((item) => (
                <article
                  className={`ab-item ${
                    item.completed ? "is-done" : "is-open"
                  }${editingId === item.id ? " is-editing" : ""}`}
                  key={item.id}
                >
                  <span className="ab-item-icon" aria-hidden>
                    {item.completed ? (
                      <Check size={18} strokeWidth={2.2} />
                    ) : (
                      <Circle size={18} strokeWidth={1.8} />
                    )}
                  </span>

                  <div className="ab-item-main">
                    {editingId === item.id ? (
                      <div className="ab-edit">
                        <label className="ad-field ab-field">
                          <span>Activity title</span>
                          <input
                            type="text"
                            value={editingTitle}
                            onChange={(event) =>
                              setEditingTitle(event.target.value)
                            }
                            maxLength={200}
                            aria-label="Edit activity title"
                          />
                        </label>

                        <label className="ad-field ab-field">
                          <span>Notes</span>
                          <textarea
                            value={editingNote}
                            onChange={(event) =>
                              setEditingNote(event.target.value)
                            }
                            maxLength={1000}
                            rows={3}
                            aria-label="Edit activity notes"
                          />
                        </label>

                        <div className="ab-item-actions">
                          <button
                            type="button"
                            className="ad-btn"
                            onClick={() => void saveEdit(item)}
                            disabled={saving}
                          >
                            <Check size={15} aria-hidden />
                            Save changes
                          </button>

                          <button
                            type="button"
                            className="ad-btn ad-btn-ghost"
                            onClick={cancelEditing}
                            disabled={saving}
                          >
                            <X size={15} aria-hidden />
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="ab-item-head">
                          <h3
                            className={`ab-item-title ${
                              item.completed ? "is-completed" : ""
                            }`}
                          >
                            {item.title}
                          </h3>

                          <span
                            className={`ab-status ${
                              item.completed
                                ? "ab-status-completed"
                                : "ab-status-pending"
                            }`}
                          >
                            {item.completed ? (
                              <>
                                <Check size={13} aria-hidden />
                                Completed
                              </>
                            ) : (
                              <>
                                <Clock size={13} aria-hidden />
                                Pending
                              </>
                            )}
                          </span>
                        </div>

                        {item.note && (
                          <p className="ab-item-note">{item.note}</p>
                        )}

                        {item.completed ? (
                          <div className="ab-completion">
                            <span className="ab-completion-icon">
                              <Heart size={15} aria-hidden />
                            </span>

                            <div>
                              <strong>
                                {item.completed_by === "her"
                                  ? "She completed this activity"
                                  : item.completed_by === "admin"
                                    ? "You completed this activity"
                                    : "Completed"}
                              </strong>

                              {item.completed_at && (
                                <time>{formatDate(item.completed_at)}</time>
                              )}
                            </div>
                          </div>
                        ) : (
                          <p className="ab-pending-note">
                            <Circle size={13} aria-hidden />
                            Waiting to be experienced together
                          </p>
                        )}

                        <div className="ab-item-footer">
                          <span className="ab-date">
                            Added {formatDate(item.created_at)}
                          </span>

                          <div className="ab-item-actions">
                            <button
                              type="button"
                              className="ad-btn ad-btn-ghost"
                              onClick={() => startEditing(item)}
                              disabled={saving}
                            >
                              <Edit3 size={15} aria-hidden />
                              Edit
                            </button>

                            <button
                              type="button"
                              className="ad-btn ad-btn-ghost"
                              onClick={() => void toggleCompletion(item)}
                              disabled={saving}
                            >
                              {item.completed ? (
                                <>
                                  <Clock size={15} aria-hidden />
                                  Mark pending
                                </>
                              ) : (
                                <>
                                  <Check size={15} aria-hidden />
                                  Mark completed
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              className="ad-btn ad-btn-ghost ab-delete"
                              onClick={() => void deleteItem(item)}
                              disabled={saving}
                              aria-label={`Delete ${item.title}`}
                            >
                              <Trash2 size={15} aria-hidden />
                              Delete
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <form className="ad-card ab-composer" onSubmit={createItem}>
          <div className="ab-composer-heading">
            <span className="ad-icon">
              <Plus size={19} aria-hidden />
            </span>

            <div>
              <h2>New activity</h2>
              <p>Add something special to our bucket list.</p>
            </div>
          </div>

          <label className="ad-field ab-field">
            <span>Activity title</span>
            <input
              type="text"
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder="e.g. Watch the sunset together"
              maxLength={200}
              required
            />
            <small>{newTitle.length}/200 characters</small>
          </label>

          <label className="ad-field ab-field">
            <span>Notes (optional)</span>
            <textarea
              value={newNote}
              onChange={(event) => setNewNote(event.target.value)}
              placeholder="Add details or little reminders about this activity…"
              rows={5}
              maxLength={1000}
            />
            <small>{newNote.length}/1000 characters</small>
          </label>

          <button
            type="submit"
            className="ad-btn ab-create"
            disabled={saving || !newTitle.trim()}
          >
            {saving ? (
              <Loader2 size={16} className="ab-spin" aria-hidden />
            ) : (
              <Plus size={16} aria-hidden />
            )}
            {saving ? "Saving…" : "Add to bucket list"}
          </button>

          <p className="ab-composer-note">
            New activities will appear in her private Our Space.
          </p>
        </form>
      </div>
    </div>
  );
}