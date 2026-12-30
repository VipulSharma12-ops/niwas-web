import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";

export const metadata: Metadata = {
  title: "Log In or Sign Up | Nivas",
  description:
    "Create your DPDP-compliant Nivas account or sign in securely with zero-brokerage housing access.",
};

export default function AuthPage() {
  return (
    <main className="container" style={{ padding: "clamp(48px, 7vw, 88px) 20px" }}>
      <div style={{ textAlign: "center", maxWidth: "560px", margin: "0 auto" }}>
        <p className="eyebrow" style={{ margin: 0 }}>
          Sign In
        </p>
        <h1
          style={{
            fontFamily: "var(--display)",
            fontWeight: 400,
            fontSize: "clamp(32px, 5vw, 48px)",
            margin: "10px 0 12px",
            lineHeight: 1.06,
          }}
        >
          Welcome to Nivas
        </h1>
        <p style={{ margin: 0, fontSize: "16px", color: "var(--ink-soft)" }}>
          Sign in to an existing account or create a verified 18+ profile with explicit India DPDP
          consent controls.
        </p>
      </div>

      <Suspense
        fallback={
          <div style={{ maxWidth: "560px", margin: "28px auto 0", textAlign: "center" }}>
            <p style={{ color: "var(--ink-soft)" }}>Loading secure authentication...</p>
          </div>
        }
      >
        <AuthCard />
      </Suspense>
    </main>
  );
}