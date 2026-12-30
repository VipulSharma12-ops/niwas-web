"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() || "";
  const attemptedRef = useRef(false);

  const [status, setStatus] = useState<"verifying" | "verified" | "error">(
    token ? "verifying" : "error"
  );
  const [message, setMessage] = useState<string>(
    token
      ? "Confirming your one-time verification token..."
      : "No verification token found in this link."
  );

  useEffect(() => {
    if (!token || attemptedRef.current) return;
    attemptedRef.current = true;

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          message?: string;
          error?: string;
        };
        if (!res.ok) {
          setStatus("error");
          setMessage(data.error || "This verification link is invalid or has expired.");
          return;
        }
        setStatus("verified");
        setMessage(data.message || "Your email address is now verified.");
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error while verifying your email. Please try again.");
      });
  }, [token]);

  return (
    <main style={{ maxWidth: "560px", margin: "0 auto", padding: "clamp(48px, 8vw, 96px) 20px" }}>
      <div
        className="motion-card"
        style={{
          background: "var(--paper-elevated)",
          border: "1px solid var(--hairline-strong)",
          padding: "clamp(24px, 4vw, 42px)",
          display: "grid",
          gap: "18px",
        }}
      >
        <p className="eyebrow" style={{ margin: 0 }}>
          Account Verification
        </p>
        <h1
          style={{
            fontFamily: "var(--display)",
            fontWeight: 400,
            fontSize: "clamp(28px, 4vw, 38px)",
            margin: 0,
            lineHeight: 1.1,
          }}
        >
          {status === "verifying"
            ? "Verifying Your Email"
            : status === "verified"
              ? "Email Verified"
              : "Verification Link Invalid"}
        </h1>
        <p
          role={status === "error" ? "alert" : "status"}
          style={{
            margin: 0,
            fontSize: "16px",
            color: status === "error" ? "var(--seal)" : "var(--ink-soft)",
          }}
        >
          {message}
        </p>
        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginTop: "8px" }}>
          <Link href="/dashboard" className="btn-seal motion-anticipate">
            Open Privacy Vault →
          </Link>
          <Link href="/auth" className="btn-ghost">
            Go to Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <main style={{ maxWidth: "560px", margin: "0 auto", padding: "72px 20px" }}>
          <p style={{ color: "var(--ink-soft)" }}>Loading verification status...</p>
        </main>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}