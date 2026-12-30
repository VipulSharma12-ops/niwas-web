"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function GoogleConsentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"SEEKER" | "OWNER">("SEEKER");
  const [confirmedAdult, setConfirmedAdult] = useState(false);
  const [acceptedPrivacyNotice, setAcceptedPrivacyNotice] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    fetch("/api/auth/google/complete", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          email?: string;
          fullName?: string;
          error?: string;
        };
        if (!res.ok || !data.email) {
          setExpired(true);
          setError(data.error || "Your Google sign-up session expired. Please try again.");
          return;
        }
        setEmail(data.email);
        setFullName(data.fullName ?? "");
      })
      .catch(() => {
        setExpired(true);
        setError("Unable to verify Google sign-up session.");
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError("Please enter your full legal name.");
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

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/google/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          role,
          isAdultConfirmed: confirmedAdult,
          acceptedPrivacyNotice,
          acceptedTerms,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        issues?: Array<{ message: string }>;
      };

      if (!response.ok || !data.ok) {
        setError(data.issues?.[0]?.message || data.error || "Unable to complete Google sign-up.");
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while completing Google registration.");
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
            Step 2 of 2
          </p>
          <h1
            style={{
              fontFamily: "var(--display)",
              fontWeight: 400,
              fontSize: "clamp(28px, 4vw, 38px)",
              margin: "8px 0 6px",
              lineHeight: 1.1,
            }}
          >
            Complete Google Sign-Up
          </h1>
          <p style={{ margin: 0, fontSize: "14.5px", color: "var(--ink-soft)" }}>
            Your Google email is already verified. Confirm your account role and explicit DPDP
            consent below — next time you will sign in with one click.
          </p>
        </div>

        {loading ? (
          <p style={{ margin: 0, color: "var(--ink-soft)" }}>Loading Google account details...</p>
        ) : expired ? (
          <div style={{ display: "grid", gap: "14px" }}>
            <p role="alert" style={{ margin: 0, color: "var(--seal)", fontSize: "15px" }}>
              {error}
            </p>
            <a href="/api/auth/google" className="btn-seal" style={{ justifySelf: "start" }}>
              Continue with Google Again →
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ display: "grid", gap: "18px" }}>
            <div
              style={{
                padding: "12px 14px",
                background: "var(--paper)",
                border: "1px solid var(--hairline)",
                fontSize: "14px",
              }}
            >
              <span style={{ color: "var(--ink-faint)", display: "block", fontSize: "12px" }}>
                Verified Google Account
              </span>
              <strong>{email}</strong>
            </div>

            <div className="field-group">
              <label htmlFor="google-fullname" className="field-label">
                Full Legal Name
              </label>
              <input
                id="google-fullname"
                type="text"
                required
                className="field-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="google-role" className="field-label">
                Account Role
              </label>
              <select
                id="google-role"
                className="field-select"
                value={role}
                onChange={(e) => setRole(e.target.value as "SEEKER" | "OWNER")}
              >
                <option value="SEEKER">Home / Flatmate Seeker</option>
                <option value="OWNER">Verified Property Owner / Host</option>
              </select>
            </div>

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

            {error ? (
              <p role="alert" style={{ margin: 0, color: "var(--seal)", fontSize: "15px" }}>
                {error}
              </p>
            ) : null}

            <button type="submit" disabled={submitting} className="btn-seal motion-anticipate">
              {submitting ? "Creating Verified Account..." : "Complete Sign-Up →"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}