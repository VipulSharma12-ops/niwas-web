"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { NivasLoader } from "@/components/motion/NivasLoader";

type AuthMode = "login" | "register" | "forgot";

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google Sign-In keys are not configured on the server yet. Use email & password or add GOOGLE_CLIENT_ID.",
  google_cancelled: "Google sign-in was cancelled. You can try again anytime.",
  google_invalid_state: "Google sign-in session expired for security. Please click Continue with Google again.",
  google_token_failed: "Unable to verify authorization with Google. Please try again.",
  google_profile_failed: "Unable to fetch your Google profile details. Please try again.",
  google_email_unverified: "Your Google account email must be verified before signing in.",
  account_erased: "This account was permanently erased under DPDP right-to-erasure.",
  rate_limited: "Too many sign-in attempts. Please wait a few minutes.",
  google_unavailable: "Google Sign-In is temporarily unavailable. Try again shortly.",
};

function GoogleLogoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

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

export function AuthCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");
  const errorParam = searchParams.get("error");

  const [mode, setMode] = useState<AuthMode>(modeParam === "login" ? "login" : "register");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<"SEEKER" | "OWNER">("SEEKER");
  const [confirmedAdult, setConfirmedAdult] = useState(false);
  const [acceptedPrivacyNotice, setAcceptedPrivacyNotice] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [error, setError] = useState<string | null>(
    errorParam ? GOOGLE_ERROR_MESSAGES[errorParam] ?? "Authentication could not be completed." : null
  );
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (modeParam === "login" || modeParam === "register") {
      setMode(modeParam);
      setShowPassword(false);
      setSuccess(null);
      setShowResend(false);
    }
  }, [modeParam]);

  useEffect(() => {
    if (errorParam) {
      setError(
        GOOGLE_ERROR_MESSAGES[errorParam] ?? "Authentication could not be completed."
      );
    }
  }, [errorParam]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setShowPassword(false);
    setError(null);
    setSuccess(null);
    setShowResend(false);
  };

  const handleResendVerification = async () => {
    setError(null);
    setResending(true);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
      });
      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      if (!response.ok) {
        setError(data.error || "Unable to resend verification email right now.");
        return;
      }
      setSuccess(data.message || "A fresh verification link has been sent to your email.");
    } catch {
      setError("Network error while requesting verification email.");
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setShowResend(false);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (mode === "forgot") {
      if (!trimmedEmail || !trimmedEmail.includes("@")) {
        setError("Please enter a valid email address.");
        return;
      }

      setSubmitting(true);
      try {
        const response = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: trimmedEmail }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          message?: string;
          error?: string;
        };
        if (!response.ok) {
          setError(data.error || "Unable to process password reset request.");
          return;
        }
        setSuccess(
          data.message ||
            "If an account exists for that email, a password reset link has been sent."
        );
      } catch {
        setError("Network error while reaching password recovery endpoint.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === "register") {
      if (trimmedName.length < 2) {
        setError("Please enter your full legal name.");
        return;
      }
      if (!trimmedEmail || !trimmedEmail.includes("@")) {
        setError("Please enter a valid email address.");
        return;
      }
      if (password.length < 10) {
        setError("Password must be at least 10 characters with upper, lower, and a number.");
        return;
      }
      if (!confirmedAdult) {
        setError("Please confirm you are 18 years or older to continue.");
        return;
      }
      if (!acceptedPrivacyNotice || !acceptedTerms) {
        setError("Please explicitly accept both the Privacy Notice and Terms of Service.");
        return;
      }
    } else if (!trimmedEmail || !password) {
      setError("Please enter both your email address and password.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "register"
          ? {
              fullName: trimmedName,
              email: trimmedEmail,
              password,
              role,
              isAdultConfirmed: confirmedAdult,
              acceptedPrivacyNotice,
              acceptedTerms,
            }
          : { email: trimmedEmail, password };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        issues?: Array<{ message: string }>;
        user?: { fullName: string; role: string; verificationTier?: string };
        verificationEmailSent?: boolean;
      };

      if (!response.ok) {
        const firstIssue = data.issues?.[0]?.message;
        setError(firstIssue || data.error || "Unable to complete authentication.");
        return;
      }

      if (mode === "register") {
        setShowResend(true);
        setSuccess(
          data.verificationEmailSent
            ? `Welcome to Nivas, ${data.user?.fullName ?? trimmedName}. Check your inbox to verify your email address.`
            : `Welcome to Nivas, ${data.user?.fullName ?? trimmedName}. Your secure HttpOnly session is active.`
        );
      } else {
        setShowResend(data.user?.verificationTier === "UNVERIFIED");
        setSuccess(
          `Signed in as ${data.user?.fullName ?? trimmedEmail}. Your secure HttpOnly session is active.`
        );
      }

      setPassword("");
      setShowPassword(false);
      router.refresh();
    } catch {
      setError("Network error while reaching authentication endpoint.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <NivasLoader
        visible={submitting}
        label={
          mode === "register"
            ? "Creating Account..."
            : mode === "login"
              ? "Signing In..."
              : "Processing..."
        }
      />
      <div
        className="motion-card"
        style={{
          background: "var(--paper-elevated)",
          border: "1px solid var(--hairline-strong)",
          padding: "clamp(24px, 4vw, 42px)",
          maxWidth: "560px",
          margin: "28px auto 0",
        }}
      >
      <div
        role="tablist"
        aria-label="Authentication Mode"
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "10px",
          marginBottom: "22px",
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "register"}
          className={mode === "register" ? "btn-seal motion-anticipate" : "btn-ghost motion-pill"}
          onClick={() => switchMode("register")}
        >
          Sign Up
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "login" || mode === "forgot"}
          className={
            mode === "login" || mode === "forgot"
              ? "btn-seal motion-anticipate"
              : "btn-ghost motion-pill"
          }
          onClick={() => switchMode("login")}
        >
          Log In
        </button>
      </div>

      {/* 1-Click Google Account Chooser */}
      {mode !== "forgot" ? (
        <div style={{ display: "grid", gap: "18px", marginBottom: "20px" }}>
          <a
            href="/api/auth/google"
            className="btn-ghost motion-pill"
            style={{
              width: "100%",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "10px",
              padding: "12px 18px",
              fontWeight: 500,
            }}
          >
            <GoogleLogoIcon />
            <span>Continue with Google</span>
          </a>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              color: "var(--ink-faint)",
              fontSize: "12px",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            <span style={{ flex: 1, height: "1px", background: "var(--hairline-strong)" }} />
            <span>or continue with email</span>
            <span style={{ flex: 1, height: "1px", background: "var(--hairline-strong)" }} />
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate style={{ display: "grid", gap: "20px" }}>
        {mode === "forgot" ? (
          <p style={{ margin: 0, fontSize: "15px", color: "var(--ink-soft)" }}>
            Enter the email address linked to your Nivas account. We will send a one-time reset
            link valid for 15 minutes.
          </p>
        ) : null}

        {mode === "register" ? (
          <>
            <div className="field-group">
              <label htmlFor="auth-fullname" className="field-label">
                Full Legal Name
              </label>
              <input
                id="auth-fullname"
                type="text"
                required
                autoComplete="name"
                placeholder="e.g. Aarav Sharma"
                className="field-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="auth-role" className="field-label">
                Account Role
              </label>
              <select
                id="auth-role"
                className="field-select"
                value={role}
                onChange={(e) => setRole(e.target.value as "SEEKER" | "OWNER")}
              >
                <option value="SEEKER">Home / Flatmate Seeker</option>
                <option value="OWNER">Verified Property Owner / Host</option>
              </select>
            </div>
          </>
        ) : null}

        <div className="field-group">
          <label htmlFor="auth-email" className="field-label">
            Email Address
          </label>
          <input
            id="auth-email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className="field-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        {mode !== "forgot" ? (
          <div className="field-group">
            <label htmlFor="auth-password" className="field-label">
              Password {mode === "register" ? "(Min 10 chars, upper, lower & number)" : ""}
            </label>
            <div style={{ position: "relative" }}>
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                placeholder="••••••••••••"
                className="field-input"
                style={{ width: "100%", paddingRight: "86px" }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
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
            {mode === "login" ? (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "6px" }}>
                <button
                  type="button"
                  onClick={() => switchMode("forgot")}
                  style={{
                    background: "none",
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                    fontSize: "13px",
                    color: "var(--ink-soft)",
                    textDecoration: "underline",
                  }}
                >
                  Forgot password?
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {mode === "register" ? (
          <div
            style={{
              display: "grid",
              gap: "12px",
              padding: "16px",
              background: "var(--paper)",
              border: "1px solid var(--hairline)",
              fontSize: "14px",
              color: "var(--ink-soft)",
            }}
          >
            <label style={{ display: "flex", gap: "10px", alignItems: "flex-start", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={confirmedAdult}
                onChange={(e) => setConfirmedAdult(e.target.checked)}
                style={{ accentColor: "var(--seal)", marginTop: "3px" }}
              />
              <span>
                I confirm I am <strong>18 years of age or older</strong>.
              </span>
            </label>

            <label style={{ display: "flex", gap: "10px", alignItems: "flex-start", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={acceptedPrivacyNotice}
                onChange={(e) => setAcceptedPrivacyNotice(e.target.checked)}
                style={{ accentColor: "var(--seal)", marginTop: "3px" }}
              />
              <span>
                I give explicit opt-in consent under the{" "}
                <Link href="/privacy" className="footer-link" style={{ color: "var(--ink)" }}>
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            <label style={{ display: "flex", gap: "10px", alignItems: "flex-start", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                style={{ accentColor: "var(--seal)", marginTop: "3px" }}
              />
              <span>
                I agree to the{" "}
                <Link href="/terms" className="footer-link" style={{ color: "var(--ink)" }}>
                  Terms of Service
                </Link>
                .
              </span>
            </label>
          </div>
        ) : null}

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
            <p style={{ margin: 0, color: "var(--earth)", fontSize: "15px", fontStyle: "italic" }}>
              {success}
            </p>
            {mode !== "forgot" ? (
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                <Link href="/dashboard" className="btn-seal" style={{ padding: "8px 16px", fontSize: "12px" }}>
                  Open Privacy Vault →
                </Link>
                <Link href="/sanctuaries" className="btn-ghost" style={{ padding: "8px 16px", fontSize: "12px" }}>
                  Explore Sanctuaries
                </Link>
                {showResend ? (
                  <button
                    type="button"
                    disabled={resending}
                    onClick={handleResendVerification}
                    className="btn-ghost"
                    style={{ padding: "8px 16px", fontSize: "12px" }}
                  >
                    {resending ? "Sending..." : "Resend Verification Email"}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <button type="submit" disabled={submitting} className="btn-seal motion-anticipate">
          {submitting
            ? mode === "forgot"
              ? "Sending Reset Link..."
              : "Verifying Cryptographic Session..."
            : mode === "register"
              ? "Create Verified Account"
              : mode === "forgot"
                ? "Send Password Reset Link"
                : "Log In Securely"}
        </button>

        {mode === "forgot" ? (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => switchMode("login")}
          >
            ← Back to Log In
          </button>
        ) : null}
      </form>
    </div>
    </>
  );
}