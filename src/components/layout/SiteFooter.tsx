"use client";

import Link from "next/link";
import { OPEN_CONSENT_EVENT } from "@/components/compliance/DpdpConsentBanner";

const PLATFORM_LINKS = [
  { href: "/sanctuaries", label: "Verified Sanctuaries" },
  { href: "/match", label: "Flatmate Compatibility" },
  { href: "/chat", label: "Private Messages" },
  { href: "/host", label: "List a Home" },
  { href: "/dashboard", label: "Account & Privacy Vault" },
] as const;

const POLICY_LINKS = [
  { href: "/privacy", label: "Privacy Notice (DPDP 2023)" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/dpdp-rights", label: "DPDP Data Rights Portal" },
] as const;

export function SiteFooter() {
  const openConsentSheet = () => {
    window.dispatchEvent(new Event(OPEN_CONSENT_EVENT));
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer
      style={{
        marginTop: "clamp(64px, 10vh, 112px)",
        borderTop: "1px solid var(--hairline-strong)",
        background: "rgba(236, 231, 220, 0.72)",
        padding: "clamp(48px, 7vh, 76px) 0 36px",
      }}
    >
      <div className="container">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "clamp(28px, 4vw, 52px)",
            alignItems: "start",
          }}
        >
          {/* Brand Column */}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
              <span
                aria-hidden="true"
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  background: "var(--seal)",
                  color: "var(--seal-ink)",
                  display: "grid",
                  placeItems: "center",
                  fontFamily: "var(--display)",
                  fontSize: "18px",
                  border: "1.5px solid rgba(250, 242, 227, 0.85)",
                  boxShadow: "0 0 0 2px rgba(29, 107, 94, 0.25)",
                }}
              >
                N
              </span>
              <strong style={{ fontFamily: "var(--display)", fontSize: "24px", fontWeight: 400 }}>
                Nivas
              </strong>
            </div>
            <p style={{ margin: 0, fontSize: "14.5px", color: "var(--ink-soft)", maxWidth: "32ch", lineHeight: 1.65 }}>
              A calm, zero-brokerage residential ledger for India — built with end-to-end encrypted
              messaging and India DPDP Act 2023 privacy rights.
            </p>
          </div>

          {/* Platform Navigation */}
          <div>
            <p className="field-label" style={{ marginBottom: "14px" }}>
              Platform
            </p>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "10px", fontSize: "15px" }}>
              {PLATFORM_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="footer-link">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal & Policies */}
          <div>
            <p className="field-label" style={{ marginBottom: "14px" }}>
              Policies & Privacy
            </p>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "10px", fontSize: "15px" }}>
              {POLICY_LINKS.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="footer-link">
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <button type="button" className="footer-link" onClick={openConsentSheet}>
                  Cookie & Consent Settings
                </button>
              </li>
            </ul>
          </div>

          {/* Grievance Officer & Contact (India DPDP Requirement) */}
          <div>
            <p className="field-label" style={{ marginBottom: "14px" }}>
              Grievance Desk
            </p>
            <div style={{ display: "grid", gap: "8px", fontSize: "14.5px", color: "var(--ink-soft)", lineHeight: 1.55 }}>
              <span>Grievance Officer · Nivas India</span>
              <a href="mailto:grievance@nivas.in" className="footer-link">
                grievance@nivas.in
              </a>
              <span style={{ fontSize: "13px", color: "var(--ink-faint)" }}>
                Acknowledged within 48 hours · Resolved within 7 working days
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Return-to-Top Row */}
        <div
          style={{
            marginTop: "clamp(36px, 6vh, 56px)",
            paddingTop: "20px",
            borderTop: "1px solid var(--hairline)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "14px",
            fontSize: "12.5px",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            fontFamily: "var(--sans)",
            color: "var(--ink-faint)",
          }}
        >
          <span>© 2026 Nivas India</span>
          <button type="button" className="footer-link" onClick={scrollToTop}>
            Back to Top ↑
          </button>
        </div>
      </div>
    </footer>
  );
}