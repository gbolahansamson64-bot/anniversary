"use client";

import "./question-manager.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock,
  Edit3,
  Eye,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  X,
} from "lucide-react";

type Answer = {
  id: string;
  body: string;
  created_at: string;
};

type Question = {
  id: string;
  body: string;
  status: "draft" | "published";
  published_at: string | null;
  created_at: string;
  updated_at: string;
  answer: Answer | null;
};

type Filter = "All" | "Unanswered" | "Answered" | "Drafts";

export default function QuestionManager() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [filter, setFilter] = useState<Filter>("All");

  const [newQuestion, setNewQuestion] = useState("");
  const [newStatus, setNewStatus] = useState<"draft" | "published">(
    "published"
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");

  const loadQuestions = useCallback(async () => {
    setError("");

    try {
      const response = await fetch("/api/admin/questions", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load questions.");
      }

      setQuestions(data.questions ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load questions."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQuestions();

    const timer = window.setInterval(() => {
      void loadQuestions();
    }, 15000);

    return () => window.clearInterval(timer);
  }, [loadQuestions]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((question) => {
      if (filter === "Drafts") return question.status === "draft";

      if (filter === "Answered") {
        return question.status === "published" && question.answer !== null;
      }

      if (filter === "Unanswered") {
        return question.status === "published" && question.answer === null;
      }

      return true;
    });
  }, [questions, filter]);

  const awaitingCount = questions.filter(
    (item) => item.status === "published" && !item.answer
  ).length;
  const answeredCount = questions.filter(
    (item) => item.status === "published" && item.answer
  ).length;
  const draftCount = questions.filter((item) => item.status === "draft").length;

  const filterCounts: Record<Filter, number> = {
    All: questions.length,
    Unanswered: awaitingCount,
    Answered: answeredCount,
    Drafts: draftCount,
  };

  async function createQuestion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const body = newQuestion.trim();

    if (!body) {
      setError("Write a question before saving.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body,
          status: newStatus,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not create the question.");
      }

      setNewQuestion("");
      setNewStatus("published");
      setSuccess(
        newStatus === "published"
          ? "Your question has been published."
          : "Your question has been saved as a draft."
      );

      await loadQuestions();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create the question."
      );
    } finally {
      setSaving(false);
    }
  }

  function startEditing(question: Question) {
    setEditingId(question.id);
    setEditingBody(question.body);
    setError("");
    setSuccess("");
  }

  function cancelEditing() {
    setEditingId(null);
    setEditingBody("");
  }

  async function saveEdit(question: Question) {
    const body = editingBody.trim();

    if (!body) {
      setError("A question cannot be empty.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/questions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: question.id,
          body,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update the question.");
      }

      setEditingId(null);
      setEditingBody("");
      setSuccess("Question updated successfully.");
      await loadQuestions();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update the question."
      );
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(question: Question) {
    const nextStatus =
      question.status === "published" ? "draft" : "published";

    const confirmed = window.confirm(
      nextStatus === "published"
        ? "Publish this question so she can see it?"
        : "Move this question back to drafts?"
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/questions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: question.id,
          status: nextStatus,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not change question status.");
      }

      setSuccess(
        nextStatus === "published"
          ? "Question published."
          : "Question moved to drafts."
      );

      await loadQuestions();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not change question status."
      );
    } finally {
      setSaving(false);
    }
  }

  function formatDate(value: string) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "Date unavailable";

    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  }

  return (
    <div className="ad-page aq-page">
      <header className="ad-pagehead">
        <span className="ad-icon ad-icon-lg">
          <FileText size={22} strokeWidth={1.7} aria-hidden />
        </span>

        <div>
          <h1>Questions</h1>
          <p>Ask something, then read what she answers.</p>
        </div>

      </header>

      <div className="aq-summary">
        <div className="ad-card aq-stat">
          <span>Total questions</span>
          <strong>{questions.length}</strong>
        </div>

        <div className="ad-card aq-stat is-awaiting">
          <span>Awaiting answers</span>
          <strong>{awaitingCount}</strong>
        </div>

        <div className="ad-card aq-stat is-answered">
          <span>Answered</span>
          <strong>{answeredCount}</strong>
        </div>
      </div>

      {error && (
        <p className="aq-alert aq-error" role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className="aq-alert aq-success" role="status">
          {success}
        </p>
      )}

      <div className="aq-layout">
        <section className="ad-card aq-question-list">
          <div className="aq-list-heading">
            <div>
              <h2>Your questions</h2>
              <p>Her answers will appear underneath each question.</p>
            </div>

            <button
              type="button"
              className="ad-btn ad-btn-ghost aq-refresh"
              onClick={() => void loadQuestions()}
              disabled={loading || saving}
            >
              <RefreshCw size={15} aria-hidden />
              Refresh
            </button>
          </div>

          <div className="ad-tabs aq-tabs" role="tablist" aria-label="Question filters">
            {(["All", "Unanswered", "Answered", "Drafts"] as Filter[]).map(
              (name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  aria-selected={filter === name}
                  className={`ad-tab${filter === name ? " is-active" : ""}`}
                  onClick={() => setFilter(name)}
                >
                  {name}
                  <span className="aq-tab-count">{filterCounts[name]}</span>
                </button>
              )
            )}
          </div>

          {loading ? (
            <div className="aq-state">
              <Loader2 size={22} className="aq-spin" aria-hidden />
              <p>Loading your questions…</p>
            </div>
          ) : filteredQuestions.length === 0 ? (
            <div className="aq-state">
              <MessageCircleQuestionFallback />
              <h3>No questions here yet</h3>
              <p>
                {filter === "All"
                  ? "Create your first question using the form."
                  : `There are no ${filter.toLowerCase()} questions right now.`}
              </p>
            </div>
          ) : (
            <div className="aq-items">
              {filteredQuestions.map((question) => {
                const kind =
                  question.status === "draft"
                    ? "draft"
                    : question.answer
                      ? "answered"
                      : "awaiting";

                return (
                  <article
                    className={`aq-item is-${kind}${
                      editingId === question.id ? " is-editing" : ""
                    }`}
                    key={question.id}
                  >
                    <span className="aq-item-icon" aria-hidden>
                      {kind === "answered" ? (
                        <Check size={18} strokeWidth={2.2} />
                      ) : kind === "awaiting" ? (
                        <Clock size={18} strokeWidth={1.8} />
                      ) : (
                        <FileText size={18} strokeWidth={1.8} />
                      )}
                    </span>

                    <div className="aq-item-main">
                      <div className="aq-item-top">
                        <span
                          className={`aq-status ${
                            question.status === "published"
                              ? "aq-status-live"
                              : "aq-status-draft"
                          }`}
                        >
                          {question.status === "published"
                            ? "Published"
                            : "Draft"}
                        </span>

                        <span className="aq-date">
                          {formatDate(question.created_at)}
                        </span>
                      </div>

                      {editingId === question.id ? (
                        <div className="aq-edit">
                          <textarea
                            value={editingBody}
                            onChange={(event) =>
                              setEditingBody(event.target.value)
                            }
                            maxLength={1000}
                            rows={4}
                            aria-label="Edit question"
                          />

                          <div className="aq-item-actions">
                            <button
                              type="button"
                              className="ad-btn"
                              onClick={() => void saveEdit(question)}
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
                          <p className="aq-question-body">{question.body}</p>

                          {question.answer ? (
                            <div className="aq-answer">
                              <div className="aq-answer-heading">
                                <span>
                                  <Check size={15} aria-hidden />
                                  Her answer
                                </span>
                                <time>
                                  {formatDate(question.answer.created_at)}
                                </time>
                              </div>
                              <p>{question.answer.body}</p>
                            </div>
                          ) : (
                            <p className="aq-no-answer">
                              {question.status === "published"
                                ? "Waiting for her answer"
                                : "This question is still a draft"}
                            </p>
                          )}

                          <div className="aq-item-actions">
                            <button
                              type="button"
                              className="ad-btn ad-btn-ghost"
                              onClick={() => startEditing(question)}
                              disabled={saving}
                            >
                              <Edit3 size={15} aria-hidden />
                              Edit
                            </button>

                            <button
                              type="button"
                              className="ad-btn ad-btn-ghost"
                              onClick={() => void changeStatus(question)}
                              disabled={saving}
                            >
                              {question.status === "published" ? (
                                <>
                                  <Eye size={15} aria-hidden />
                                  Move to drafts
                                </>
                              ) : (
                                <>
                                  <Send size={15} aria-hidden />
                                  Publish
                                </>
                              )}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <form className="ad-card aq-composer" onSubmit={createQuestion}>
          <div className="aq-composer-heading">
            <span className="ad-icon">
              <Plus size={19} aria-hidden />
            </span>
            <div>
              <h2>New question</h2>
              <p>Write something you would love her to answer.</p>
            </div>
          </div>

          <label className="ad-field aq-field">
            <span>Your question</span>
            <textarea
              value={newQuestion}
              onChange={(event) => setNewQuestion(event.target.value)}
              placeholder="What is a moment from this year you would relive?"
              rows={6}
              maxLength={1000}
              required
            />
            <small>{newQuestion.length}/1000 characters</small>
          </label>

          <div className="ad-field aq-field">
            <span id="aq-visibility-label">When should she see it?</span>
            <div
              className="aq-segment"
              role="group"
              aria-labelledby="aq-visibility-label"
            >
              <button
                type="button"
                className={newStatus === "published" ? "is-active" : ""}
                aria-pressed={newStatus === "published"}
                onClick={() => setNewStatus("published")}
              >
                <Send size={15} aria-hidden />
                Publish now
              </button>

              <button
                type="button"
                className={newStatus === "draft" ? "is-active" : ""}
                aria-pressed={newStatus === "draft"}
                onClick={() => setNewStatus("draft")}
              >
                <FileText size={15} aria-hidden />
                Save as draft
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="ad-btn aq-create"
            disabled={saving || !newQuestion.trim()}
          >
            {saving ? (
              <Loader2 size={16} className="aq-spin" aria-hidden />
            ) : newStatus === "published" ? (
              <Send size={16} aria-hidden />
            ) : (
              <FileText size={16} aria-hidden />
            )}
            {saving
              ? "Saving…"
              : newStatus === "published"
                ? "Publish question"
                : "Save draft"}
          </button>

          <p className="aq-composer-note">
            Published questions appear in her private Our Space.
          </p>
        </form>
      </div>
    </div>
  );
}

function MessageCircleQuestionFallback() {
  return (
    <span className="aq-empty-icon" aria-hidden>
      <FileText size={24} />
    </span>
  );
}