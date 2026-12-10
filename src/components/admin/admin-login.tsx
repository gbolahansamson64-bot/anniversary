"use client";

import { Heart, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import "./admin.css";

export default function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!password || loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Something went wrong. Please try again.");
      setPassword("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="ad-root ad-root-login">
      <form className="ad-card ad-login" onSubmit={submit}>
        <span className="ad-login-mark"><Heart size={26} fill="currentColor" aria-hidden /></span>
        <h1>Admin sign in</h1>
        <p className="ad-muted">Only for you. This is separate from her private code.</p>
        <label className="ad-field">
          <span>Password</span>
          {/* A one-line textarea shown as dots, so Chrome does not put its password / card / address bar above the keyboard. Enter still signs in. */}
          <textarea className="ad-secret" rows={1} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go" aria-label="Password" value={password} onChange={(event) => { setPassword(event.target.value.replace(/[\r\n]/g, "")); setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} autoFocus required />
        </label>
        {error && <p className="ad-error" role="alert">{error}</p>}
        <button type="submit" className="ad-btn ad-login-btn" disabled={loading || !password}><Lock size={15} aria-hidden /> {loading ? "Signing in…" : "Sign in"}</button>
      </form>
    </div>
  );
}