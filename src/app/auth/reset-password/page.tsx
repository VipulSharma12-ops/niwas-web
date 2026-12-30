"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function EyeToggleIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20C7 20 2.73 16.89 1 12c.92-2.61 2.66-4.82 4.94-6.26" />
      <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 8a11.83 11.83 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!token) {
      setError("Reset token is missing. Request a new password reset link.");
      return;
    }
    if (password.length < 10) {
      setError("Password must be at least 10 characters with upper, lower, and a number.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Both passwords must match.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
        issues?: Array<{ message: string }>;
      };

      if (!response.ok) {
        setError(data.issues?.[0]?.message || data.error || "Unable to reset password.");
        return;
      }

      setSuccess(
        data.message ||
          "Your password has been updated. Sign in with your new password."
      );
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setShowConfirmPassword(false);
    } catch {
      setError("Network error while updating your password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={{ maxWidth: "560px", margin: "0 auto", padding: "clamp(48px, 8vw, 96px) 20px" }}>
      <div
        className="motion-card"
        style={{
          background: "var(--paper-elevated)",
          border: "1px solid var(--hairline-strong)",
          padding: "clamp(24px, 4vw, 42px)",
          display: "grid",
          gap: "20px",
        }}
      >
        <div>
          <p className="eyebrow" style={{ margin: 0 }}>
            Password Recovery
          </p>
          <h1
            style={{
              fontFamily: "var(--display)",
              fontWeight: 400,
              fontSize: "clamp(28px, 4vw, 38px)",
              margin: "8px 0 0",
              lineHeight: 1.1,
            }}
          >
            Set a New Password
          </h1>
        </div>

        {!token ? (
          <div style={{ display: "grid", gap: "14px" }}>
            <p role="alert" style={{ margin: 0, color: "var(--seal)", fontSize: "15px" }}>
              This password reset link is incomplete or expired.
            </p>
            <Link href="/auth?mode=login" className="btn-seal" style={{ justifySelf: "start" }}>
              Request a New Link →
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ display: "grid", gap: "18px" }}>
            <div className="field-group">
              <label htmlFor="reset-password" className="field-label">
                New Password (Min 10 chars, upper, lower & number)
              </label>
              <div style={{ position: "relative" }}>
                <input
                  id="reset-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  placeholder="••••••••••••"
                  className="field-input"
                  style={{ width: "100%", paddingRight: "86px" }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide new password" : "Show new password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                  style={{
                    position: "absolute",
                    right: "10px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    background: "none",
                    border: "none",
                    padding: "4px 6px",
                    cursor: "pointer",
                    fontSize: "12px",
                    letterSpacing: "0.04em",
                    color: "var(--ink-soft)",
                  }}
                >
                  <EyeToggleIcon visible={showPassword} />
                  <span>{showPassword ? "Hide" : "Show"}</span>
                </button>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="reset-password-confirm" className="field-label">
                Confirm New Password
              </label>
              <div style={{ position: "relative" }}>
                <input
                  id="reset-password-confirm"
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  placeholder="••••••••••••"
                  className="field-input"
                  style={{ width: "100%", paddingRight: "86px" }}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={
                    showConfirmPassword ? "Hide confirm password" : "Show confirm password"
                  }
                  aria-pressed={showConfirmPassword}
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  style={{
                    position: "absolute",
                    right: "10px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    background: "none",
                    border: "none",
                    padding: "4px 6px",
                    cursor: "pointer",
                    fontSize: "12px",
                    letterSpacing: "0.04em",
                    color: "var(--ink-soft)",
                  }}
                >
                  <EyeToggleIcon visible={showConfirmPassword} />
                  <span>{showConfirmPassword ? "Hide" : "Show"}</span>
                </button>
              </div>
            </div>

            {error ? (
              <p role="alert" style={{ margin: 0, color: "var(--seal)", fontSize: "15px" }}>
                {error}
              </p>
            ) : null}

            {success ? (
              <div
                role="status"
                style={{
                  display: "grid",
                  gap: "12px",
                  padding: "14px 16px",
                  border: "1px solid var(--hairline-strong)",
                  background: "var(--paper)",
                }}
              >
                <p style={{ margin: 0, color: "var(--earth)", fontSize: "15px" }}>{success}</p>
                <Link href="/auth?mode=login" className="btn-seal" style={{ justifySelf: "start" }}>
                  Log In Now →
                </Link>
              </div>
            ) : (
              <button type="submit" disabled={submitting} className="btn-seal motion-anticipate">
                {submitting ? "Updating Password..." : "Update Password"}
              </button>
            )}
          </form>
        )}
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main style={{ maxWidth: "560px", margin: "0 auto", padding: "72px 20px" }}>
          <p style={{ color: "var(--ink-soft)" }}>Loading password recovery...</p>
        </main>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}