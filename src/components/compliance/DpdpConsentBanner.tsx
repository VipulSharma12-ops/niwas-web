"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const STORAGE_KEY = "nivas_dpdp_consent_v1";
const CONSENT_VERSION = "2026-12-v1";
export const OPEN_CONSENT_EVENT = "nivas:open-consent";

interface ConsentRecord {
  version: string;
  essential: true;
  preferences: boolean;
  decidedAt: string;
}

export function DpdpConsentBanner() {
  const [open, setOpen] = useState(false);
  const [preferencesAllowed, setPreferencesAllowed] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        setOpen(true);
      } else {
        const parsed = JSON.parse(raw) as Partial<ConsentRecord>;
        if (parsed.version !== CONSENT_VERSION) {
          setOpen(true);
        } else {
          setPreferencesAllowed(Boolean(parsed.preferences));
        }
      }
    } catch {
      setOpen(true);
    }

    const handleReopen = () => setOpen(true);
    window.addEventListener(OPEN_CONSENT_EVENT, handleReopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, handleReopen);
  }, []);

  const saveDecision = (allowPreferences: boolean) => {
    const record: ConsentRecord = {
      version: CONSENT_VERSION,
      essential: true,
      preferences: allowPreferences,
      decidedAt: new Date().toISOString(),
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Storage blocked by strict browser privacy mode; respect session choice silently.
    }
    setPreferencesAllowed(allowPreferences);
    setOpen(false);
  };

  if (!open) return null;

  return (
    <aside
      className="consent-sheet"
      role="dialog"
      aria-modal="false"
      aria-labelledby="dpdp-consent-title"
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
          <p className="eyebrow" id="dpdp-consent-title">
            India DPDP Privacy & Cookie Notice
          </p>
          <span
            style={{
              fontFamily: "var(--sans)",
              fontSize: "11px",
              letterSpacing: "0.12em",
              color: "var(--ink-faint)",
              textTransform: "uppercase",
            }}
          >
            Zero Third-Party Ad Trackers
          </span>
        </div>

        <p style={{ margin: 0, fontSize: "15px", color: "var(--ink-soft)", maxWidth: "74ch" }}>
          Nivas uses strictly necessary session storage to keep authentication and CSRF protections secure.
          Optional preference storage remembers your neighbourhood filter and reading settings. You can
          withdraw consent or request data erasure anytime via our{" "}
          <Link href="/privacy" style={{ textDecoration: "underline", textUnderlineOffset: "3px" }}>
            Privacy Notice
          </Link>{" "}
          or{" "}
          <Link href="/dpdp-rights" style={{ textDecoration: "underline", textUnderlineOffset: "3px" }}>
            DPDP User Rights Portal
          </Link>
          .
        </p>

        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "14px",
            cursor: "pointer",
            width: "fit-content",
          }}
        >
          <input
            type="checkbox"
            checked={preferencesAllowed}
            onChange={(e) => setPreferencesAllowed(e.target.checked)}
            style={{ accentColor: "var(--seal)", width: "16px", height: "16px" }}
          />
          <span>Allow optional local preference storage (neighbourhood & display settings)</span>
        </label>

        <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", paddingTop: "4px" }}>
          <button type="button" className="btn-ghost" onClick={() => saveDecision(false)}>
            Essential Only
          </button>
          <button
            type="button"
            className="btn-seal"
            onClick={() => saveDecision(preferencesAllowed || true)}
          >
            Save & Continue
          </button>
        </div>
      </div>
    </aside>
  );
}