import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Notice (India DPDP)",
  description: "How Nivas collects, protects, retains, and erases personal data under India's DPDP Act 2023.",
};

export default function PrivacyPage() {
  return (
    <article className="container-narrow" style={{ paddingBlock: "clamp(40px, 7vh, 72px)" }}>
      <p className="eyebrow">India DPDP Act 2023 Compliance</p>
      <h1 className="display-h2" style={{ fontSize: "clamp(38px, 5vw, 62px)" }}>
        Privacy Notice
      </h1>
      <p style={{ color: "var(--ink-faint)", fontFamily: "var(--sans)", fontSize: "12px", letterSpacing: "0.14em", textTransform: "uppercase" }}>
        Effective Date: December 2026 · Plain-Language Disclosure
      </p>

      <hr className="editorial-rule" style={{ margin: "28px 0 36px" }} />

      <section style={{ display: "grid", gap: "26px", fontSize: "17px", color: "var(--ink-soft)" }}>
        <div>
          <h2 style={{ fontFamily: "var(--display)", fontSize: "30px", color: "var(--ink)", margin: "0 0 8px", fontWeight: 400 }}>
            1. What We Collect & Why
          </h2>
          <p style={{ margin: 0 }}>
            We only collect personal data you explicitly provide for housing and flatmate matching: your
            name, email address, city preference, lifestyle compatibility answers, and listing details.
            We never purchase third-party data broker profiles or embed advertising trackers.
          </p>
        </div>

        <div>
          <h2 style={{ fontFamily: "var(--display)", fontSize: "30px", color: "var(--ink)", margin: "0 0 8px", fontWeight: 400 }}>
            2. Security Safeguards & Zero-PII Verification
          </h2>
          <p style={{ margin: 0 }}>
            All traffic enforces HTTPS/HSTS, secrets are strictly server-side, passwords use modern
            salted hashing, and private chats use end-to-end encryption. Identity checks verify a
            cryptographic attestation without storing raw government ID photographs.
          </p>
        </div>

        <div>
          <h2 style={{ fontFamily: "var(--display)", fontSize: "30px", color: "var(--ink)", margin: "0 0 8px", fontWeight: 400 }}>
            3. Retention & Erasure
          </h2>
          <p style={{ margin: 0 }}>
            Personal data is erased once its stated purpose ends or when you withdraw consent and request
            account deletion, except where Indian law requires retaining minimal audit records.
          </p>
        </div>

        <div>
          <h2 style={{ fontFamily: "var(--display)", fontSize: "30px", color: "var(--ink)", margin: "0 0 8px", fontWeight: 400 }}>
            4. Your Rights & Grievance Redressal
          </h2>
          <p style={{ margin: 0 }}>
            Under the Digital Personal Data Protection Act, you have the right to request a summary of
            your data, correct inaccuracies, erase your account, withdraw consent, or nominate a
            representative. Submit requests directly through our{" "}
            <Link href="/dpdp-rights" style={{ color: "var(--seal)", textDecoration: "underline", textUnderlineOffset: "3px" }}>
              DPDP User Rights Portal
            </Link>{" "}
            or email our Grievance Officer at <strong>grievance@nivas.in</strong>.
          </p>
        </div>
      </section>
    </article>
  );
}