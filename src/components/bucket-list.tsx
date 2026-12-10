
"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Heart, LoaderCircle, RefreshCw } from "lucide-react";
import "./bucket-list.css";

type BucketItem = {
  id: string;
  title: string;
  note: string | null;
  completed: boolean;
  completed_at: string | null;
  completed_by: "admin" | "her" | null;
  created_at: string;
};

export default function BucketList() {
  const [items, setItems] = useState<BucketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadItems = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);

    try {
      const response = await fetch("/api/private/bucket-list", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load our bucket list.");
      }

      setItems(data.items ?? []);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load our bucket list. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems(true);

    const timer = window.setInterval(() => {
      void loadItems();
    }, 15000);

    return () => window.clearInterval(timer);
  }, [loadItems]);

  async function toggleCompletion(item: BucketItem) {
    if (updatingId) return;

    const nextCompleted = !item.completed;

    setUpdatingId(item.id);
    setError("");
    setSuccess("");

    // Update the interface immediately for a smoother experience.
    setItems((current) =>
      current.map((entry) =>
        entry.id === item.id
          ? { ...entry, completed: nextCompleted }
          : entry
      )
    );

    try {
      const response = await fetch("/api/private/bucket-list", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: item.id,
          completed: nextCompleted,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update this activity.");
      }

      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? data.item : entry
        )
      );

      setSuccess(
        nextCompleted
          ? "One more beautiful memory for us ❤️"
          : "Activity moved back to our plans."
      );
    } catch (err) {
      // Restore the original state if the update fails.
      setItems((current) =>
        current.map((entry) =>
          entry.id === item.id ? item : entry
        )
      );

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const completedCount = items.filter((item) => item.completed).length;
  const remainingCount = items.length - completedCount;
  const progress =
    items.length > 0
      ? Math.round((completedCount / items.length) * 100)
      : 0;

  return (
    <div className="bl-page">
      <section className="bl-intro">
        <div className="bl-intro-icon">
          <Heart size={25} fill="currentColor" />
        </div>

        <span className="bl-eyebrow">OUR LITTLE DREAMS</span>

        <h2>Things we'll do together</h2>

        <p>
          Every little adventure, every big dream, and every beautiful
          moment still waiting for us.
        </p>
      </section>

      <section className="bl-progress">
        <div className="bl-progress-heading">
          <div>
            <span>OUR JOURNEY SO FAR</span>
            <strong>{progress}%</strong>
          </div>

          <span>
            {completedCount} of {items.length} completed
          </span>
        </div>

        <div
          className="bl-progress-track"
          role="progressbar"
          aria-label="Bucket list progress"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="bl-progress-fill"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="bl-stats">
          <span>{completedCount} beautiful memories made</span>
          <span>{remainingCount} dreams to go</span>
        </div>
      </section>

      {error && (
        <div className="bl-message bl-error" role="alert">
          {error}
          <button type="button" onClick={() => void loadItems(true)}>
            Try again
          </button>
        </div>
      )}

      {success && (
        <p className="bl-message bl-success" role="status">
          {success}
        </p>
      )}

      <div className="bl-list-heading">
        <div>
          <span>MADE FOR US</span>
          <h3>Our bucket list</h3>
        </div>

        <button
          type="button"
          className="bl-refresh"
          onClick={() => void loadItems(true)}
          disabled={loading}
          aria-label="Refresh bucket list"
        >
          <RefreshCw size={17} />
        </button>
      </div>

      {loading ? (
        <div className="bl-loading" role="status">
          <LoaderCircle size={25} className="bl-spinner" />
          <p>Gathering our little dreams...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="bl-empty">
          <Heart size={30} />
          <h3>Our story is still unfolding</h3>
          <p>
            There are no activities here just yet. The beautiful plans
            we add together will appear here.
          </p>
        </div>
      ) : (
        <div className="bl-items">
          {items.map((item) => (
            <article
              key={item.id}
              className={`bl-item${item.completed ? " is-completed" : ""}`}
            >
              <button
                type="button"
                className="bl-check"
                onClick={() => void toggleCompletion(item)}
                disabled={updatingId !== null}
                aria-label={
                  item.completed
                    ? `Mark ${item.title} as not completed`
                    : `Mark ${item.title} as completed`
                }
                aria-pressed={item.completed}
              >
                {updatingId === item.id ? (
                  <LoaderCircle size={19} className="bl-spinner" />
                ) : item.completed ? (
                  <Check size={19} />
                ) : null}
              </button>

              <div className="bl-item-content">
                <h4>{item.title}</h4>

                {item.note && <p>{item.note}</p>}

                <span className="bl-item-status">
                  {item.completed
                    ? item.completed_by === "her"
                      ? "You made this memory ❤️"
                      : "This dream came true ❤️"
                    : "Still waiting for its moment"}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {items.length > 0 && completedCount === items.length && (
        <div className="bl-all-complete">
          <Heart size={24} fill="currentColor" />
          <p>Look at us, making all our dreams come true. ❤️</p>
        </div>
      )}
    </div>
  );
}
