"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Heart,
  LoaderCircle,
  MessageCircleQuestion,
  RefreshCw,
  Send,
} from "lucide-react";
import "./questions-view.css";

type QuestionAnswer = {
  id: string;
  question_id: string;
  body: string;
  created_at: string;
};

type PublishedQuestion = {
  id: string;
  body: string;
  published_at: string | null;
  answer: QuestionAnswer | null;
};

const MAX_ANSWER_LENGTH = 5000;
const DRAFT_KEY_PREFIX = "our-space-question-draft:";

function readDraft(id: string) {
  try {
    return window.sessionStorage.getItem(DRAFT_KEY_PREFIX + id) ?? "";
  } catch {
    return "";
  }
}

function writeDraft(id: string, value: string) {
  try {
    if (value) window.sessionStorage.setItem(DRAFT_KEY_PREFIX + id, value);
    else window.sessionStorage.removeItem(DRAFT_KEY_PREFIX + id);
  } catch {
    /* storage unavailable (e.g. private browsing): the draft just stays in memory */
  }
}

function formatDate(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function QuestionsView() {
  const [questions, setQuestions] = useState<PublishedQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [justSentId, setJustSentId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const submittingRef = useRef(false);

  const loadQuestions = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);

    try {
      const response = await fetch("/api/private/questions", {
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Could not load your questions.");
      }

      setQuestions(data.questions ?? []);
      setLoadError("");
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "Could not load your questions. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQuestions(true);

    const timer = window.setInterval(() => {
      void loadQuestions();
    }, 30_000);

    return () => window.clearInterval(timer);
  }, [loadQuestions]);

  // While she types her answer, the phone keyboard should slide over the bottom menu, not push it up.
  // This only flags the page while the answer box is focused; the styling is in questions-view.css.
  useEffect(() => {
    const root = document.documentElement;
    const isAnswerBox = (target: EventTarget | null) =>
      target instanceof HTMLElement && target.id === "qv-answer";
    const onFocusIn = (event: FocusEvent) => {
      if (isAnswerBox(event.target)) root.setAttribute("data-qv-typing", "true");
    };
    const onFocusOut = (event: FocusEvent) => {
      if (isAnswerBox(event.target)) root.removeAttribute("data-qv-typing");
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      root.removeAttribute("data-qv-typing");
    };
  }, []);

  const openQuestion = useMemo(
    () => questions.find((question) => question.id === openId) ?? null,
    [questions, openId]
  );

  // If a question is unpublished while she has it open, send her back to the list gently.
  useEffect(() => {
    if (openId && !loading && !loadError && !openQuestion) {
      setOpenId(null);
      setConfirming(false);
      setNotice("That question isn't available right now.");
    }
  }, [openId, openQuestion, loading, loadError]);

  const waiting = questions.filter((question) => !question.answer);
  const answered = questions.filter((question) => question.answer);

  function open(question: PublishedQuestion) {
    setOpenId(question.id);
    setConfirming(false);
    setSubmitError("");
    setNotice("");
    setJustSentId(null);
    if (!question.answer) {
      setDrafts((current) =>
        current[question.id] !== undefined
          ? current
          : { ...current, [question.id]: readDraft(question.id) }
      );
    }
  }

  function backToList() {
    setOpenId(null);
    setConfirming(false);
    setSubmitError("");
    setJustSentId(null);
  }

  function updateDraft(id: string, value: string) {
    setDrafts((current) => ({ ...current, [id]: value }));
    writeDraft(id, value);
    setSubmitError("");
    setConfirming(false);
  }

  async function submitAnswer(question: PublishedQuestion) {
    if (submittingRef.current) return;

    const body = (drafts[question.id] ?? "").trim();

    if (!body) {
      setSubmitError("Write your answer first, my love.");
      setConfirming(false);
      return;
    }

    if (body.length > MAX_ANSWER_LENGTH) {
      setSubmitError(`Your answer is a little too long (max ${MAX_ANSWER_LENGTH} characters).`);
      setConfirming(false);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError("");

    try {
      const response = await fetch("/api/private/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question_id: question.id, body }),
      });
      const data = await response.json().catch(() => ({}));

      if (response.status === 409) {
        // Already answered (for example from another device): show what was saved.
        await loadQuestions();
        writeDraft(question.id, "");
        setConfirming(false);
        setNotice("You've already answered this one. Here's what you wrote.");
        return;
      }

      if (!response.ok || !data.answer) {
        throw new Error(
          data.message || "Your answer could not be saved. Please try again."
        );
      }

      setQuestions((current) =>
        current.map((item) =>
          item.id === question.id ? { ...item, answer: data.answer } : item
        )
      );
      writeDraft(question.id, "");
      setDrafts((current) => {
        const next = { ...current };
        delete next[question.id];
        return next;
      });
      setConfirming(false);
      setJustSentId(question.id);
    } catch (error) {
      setConfirming(false);
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Your answer could not be saved. Please try again."
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  /* ───────────── Single question ───────────── */
  if (openQuestion) {
    const draft = drafts[openQuestion.id] ?? "";
    const trimmedLength = draft.trim().length;

    return (
      <div className="qv-page">
        <button type="button" className="qv-back" onClick={backToList}>
          <ArrowLeft size={15} aria-hidden />
          All questions
        </button>

        <article className="qv-card qv-question-card">
          <span className="qv-eyebrow">
            {openQuestion.published_at
              ? `ASKED ${formatDate(openQuestion.published_at).toUpperCase()}`
              : "A QUESTION FOR YOU"}
          </span>
          <p className="qv-question-text">{openQuestion.body}</p>
        </article>

        {justSentId === openQuestion.id && openQuestion.answer && (
          <p className="qv-banner qv-banner-success" role="status">
            <Heart size={15} fill="currentColor" aria-hidden />
            Sent, my love. Thank you for sharing this with me.
          </p>
        )}

        {notice && (
          <p className="qv-banner" role="status">
            {notice}
          </p>
        )}

        {openQuestion.answer ? (
          <section className="qv-card qv-answer-card" aria-label="Your answer">
            <div className="qv-answer-head">
              <span>
                <Check size={14} aria-hidden />
                Your answer
              </span>
              <time dateTime={openQuestion.answer.created_at}>
                {formatDateTime(openQuestion.answer.created_at)}
              </time>
            </div>
            <p className="qv-answer-text">{openQuestion.answer.body}</p>
          </section>
        ) : (
          <form
            className="qv-card qv-compose"
            onSubmit={(event) => {
              event.preventDefault();
              if (submitting) return;
              if (!trimmedLength) {
                setSubmitError("Write your answer first, my love.");
                return;
              }
              setConfirming(true);
            }}
          >
            <label htmlFor="qv-answer">Your answer</label>
            <textarea
              id="qv-answer"
              value={draft}
              onChange={(event) =>
                updateDraft(openQuestion.id, event.target.value)
              }
              placeholder="Take your time. Write whatever is in your heart…"
              rows={8}
              maxLength={MAX_ANSWER_LENGTH}
              disabled={submitting}
              autoComplete="off"
            />
            <small>
              {draft.length}/{MAX_ANSWER_LENGTH}
            </small>

            {submitError && (
              <p className="qv-banner qv-banner-error" role="alert">
                {submitError}
              </p>
            )}

            {confirming ? (
              <div className="qv-confirm" role="group" aria-label="Confirm sending">
                <p>
                  Ready to send? Once it’s sent, I’ll be able to read it and it
                  can’t be changed.
                </p>
                <div className="qv-confirm-actions">
                  <button
                    type="button"
                    className="qv-btn qv-btn-ghost"
                    onClick={() => setConfirming(false)}
                    disabled={submitting}
                  >
                    Keep writing
                  </button>
                  <button
                    type="button"
                    className="qv-btn"
                    onClick={() => void submitAnswer(openQuestion)}
                    disabled={submitting}
                  >
                    {submitting ? (
                      <LoaderCircle size={16} className="qv-spin" aria-hidden />
                    ) : (
                      <Send size={16} aria-hidden />
                    )}
                    {submitting ? "Sending…" : "Send it"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="submit"
                className="qv-btn qv-btn-wide"
                disabled={submitting || trimmedLength === 0}
              >
                <Send size={16} aria-hidden />
                Send my answer
              </button>
            )}
          </form>
        )}
      </div>
    );
  }

  /* ───────────── Question list ───────────── */
  return (
    <div className="qv-page">
      <section className="qv-intro">
        <span className="qv-intro-icon" aria-hidden>
          <MessageCircleQuestion size={25} />
        </span>
        <span className="qv-eyebrow">JUST BETWEEN US</span>
        <h2>A little something I want to ask you</h2>
        <p>
          Little questions I’d love to know the answers to. Answer them
          whenever your heart feels like it.
        </p>
      </section>

      {notice && (
        <p className="qv-banner" role="status">
          {notice}
        </p>
      )}

      {loadError && (
        <div className="qv-banner qv-banner-error qv-banner-row" role="alert">
          <span>{loadError}</span>
          <button type="button" onClick={() => void loadQuestions(true)}>
            <RefreshCw size={13} aria-hidden />
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div className="qv-state" role="status">
          <LoaderCircle size={26} className="qv-spin" aria-hidden />
          <p>Gathering my questions for you…</p>
        </div>
      ) : questions.length === 0 && !loadError ? (
        <div className="qv-state">
          <Heart size={28} fill="currentColor" aria-hidden />
          <h3>Nothing here yet</h3>
          <p>
            No questions for you just yet, my love. I’ll leave something here
            for you soon. ❤️
          </p>
        </div>
      ) : (
        <>
          {waiting.length > 0 && (
            <section className="qv-group" aria-label="Questions waiting for you">
              <h3 className="qv-group-title">
                <span>WAITING FOR YOU</span>
                <b>{waiting.length}</b>
              </h3>
              {waiting.map((question) => (
                <QuestionRow
                  key={question.id}
                  question={question}
                  onOpen={() => open(question)}
                />
              ))}
            </section>
          )}

          {answered.length > 0 && (
            <section className="qv-group" aria-label="Questions you have answered">
              <h3 className="qv-group-title">
                <span>YOUR ANSWERS</span>
                <b>{answered.length}</b>
              </h3>
              {answered.map((question) => (
                <QuestionRow
                  key={question.id}
                  question={question}
                  onOpen={() => open(question)}
                />
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function QuestionRow({
  question,
  onOpen,
}: {
  question: PublishedQuestion;
  onOpen: () => void;
}) {
  const isAnswered = Boolean(question.answer);

  return (
    <button
      type="button"
      className={`qv-row${isAnswered ? " is-answered" : ""}`}
      onClick={onOpen}
    >
      <span className="qv-row-icon" aria-hidden>
        {isAnswered ? (
          <Check size={17} strokeWidth={2.4} />
        ) : (
          <Heart size={17} fill="currentColor" />
        )}
      </span>
      <span className="qv-row-copy">
        <small>
          {isAnswered
            ? `Answered ${formatDate(question.answer?.created_at ?? null)}`
            : question.published_at
              ? `Asked ${formatDate(question.published_at)}`
              : "A question for you"}
        </small>
        <strong>{question.body}</strong>
      </span>
      <span className="qv-row-tag">{isAnswered ? "View" : "Answer"}</span>
    </button>
  );
}