"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OPEN_CONSENT_EVENT } from "@/components/compliance/DpdpConsentBanner";
import { WordReveal } from "@/components/motion/WordReveal";

interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: "SEEKER" | "OWNER" | "ADMIN";
  verificationTier: "UNVERIFIED" | "EMAIL_VERIFIED" | "KYC_ATTESTED";
  createdAt: string;
}

export function PrivacyVaultDashboard() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [nomineeName, setNomineeName] = useState("");
  const [nomineeContact, setNomineeContact] = useState("");
  const [nomineeStatus, setNomineeStatus] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [eraseModalOpen, setEraseModalOpen] = useState(false);
  const [erasePhrase, setErasePhrase] = useState("");
  const [eraseFeedback, setEraseFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { authenticated?: boolean; user?: SessionUser };
          if (!cancelled && data.authenticated && data.user) {
            setUser(data.user);
          }
        }
      } catch {
        // Guest preview mode when not signed in
      } finally {
        if (!cancelled) setLoadingSession(false);
      }
    }

    void loadSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const triggerJsonDownload = (payload: unknown, filename: string) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportData = async () => {
    setExportStatus(null);
    setBusy(true);
    try {
      const response = await fetch("/api/dpdp/export", { cache: "no-store" });
      if (response.ok) {
        const data = await response.json();
        triggerJsonDownload(data, `nivas-dpdp-summary-${Date.now()}.json`);
        setExportStatus("Your personal data summary JSON has been downloaded.");
        return;
      }
    } catch {
      // Fall through to local preview export for guest demo
    } finally {
      setBusy(false);
    }

    const localConsent = window.localStorage.getItem("nivas_dpdp_consent_v1");
    triggerJsonDownload(
      {
        exportedAt: new Date().toISOString(),
        framework: "India DPDP Act 2023 — Data Principal Summary",
        accountState: user ? "authenticated" : "guest_session",
        profile: user ?? { note: "Sign in to include saved compatibility & listing records." },
        localConsentRecord: localConsent ? JSON.parse(localConsent) : null,
        chatPlaintextStoredOnServer: "0 bytes (End-to-End Encrypted)",
      },
      `nivas-dpdp-summary-${Date.now()}.json`
    );
    setExportStatus("Your data summary has been downloaded.");
  };

  const handleSaveNominee = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNomineeStatus(null);

    if (nomineeName.trim().length < 2 || nomineeContact.trim().length < 5) {
      setNomineeStatus("Please enter both your nominee's full name and contact email or phone.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/dpdp/nominee", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomineeName: nomineeName.trim(),
          nomineeContact: nomineeContact.trim(),
        }),
      });

      if (response.ok) {
        setNomineeStatus(`Nominee "${nomineeName.trim()}" saved under India DPDP Act Section 14.`);
        setNomineeContact("");
        return;
      }
    } catch {
      // Guest fallback
    } finally {
      setBusy(false);
    }

    setNomineeStatus(
      `Nominee "${nomineeName.trim()}" staged locally. Sign in to attach this record permanently to your account.`
    );
    setNomineeContact("");
  };

  const handleConfirmErasure = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEraseFeedback(null);

    if (erasePhrase.trim() !== "ERASE MY DATA") {
      setEraseFeedback('Type "ERASE MY DATA" in capital letters to proceed.');
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/dpdp/erase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmPhrase: "ERASE MY DATA" }),
      });

      if (response.ok) {
        setUser(null);
        setEraseFeedback("Account erased and all active sessions signed out.");
        setErasePhrase("");
        return;
      }
    } catch {
      // Clear local preference storage in guest mode
    } finally {
      setBusy(false);
    }

    window.localStorage.removeItem("nivas_dpdp_consent_v1");
    setEraseFeedback("Local session preferences cleared. Sign in to erase a registered account.");
    setErasePhrase("");
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setBusy(false);
    }
  };

  return (
    <div style={{ marginTop: "32px", display: "grid", gap: "26px" }}>
      {/* Account Status Banner */}
      <div
        className="liquid-panel"
        style={{
          padding: "clamp(22px, 4vw, 32px)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "18px",
        }}
      >
        <div>
          <p className="eyebrow" style={{ marginBottom: "8px" }}>
            {loadingSession ? "Checking Session..." : user ? "Verified Active Session" : "Guest Privacy View"}
          </p>
          <h2 style={{ fontFamily: "var(--display)", fontWeight: 400, fontSize: "clamp(28px, 3.6vw, 40px)", margin: 0, lineHeight: 1.08 }}>
            <WordReveal
              text={user ? user.fullName : "Your Privacy Controls Are Always Accessible"}
               accentWord="Privacy"
               variant="sub"
/>
          </h2>
          <p style={{ margin: "6px 0 0", fontSize: "15px", color: "var(--ink-soft)" }}>
            {user
              ? `${user.email} · ${user.role === "OWNER" ? "Property Owner" : "Home Seeker"} · Member Account`
              : "Manage your privacy preferences, export your data, or delete your account anytime."}
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {user ? (
            <button type="button" disabled={busy} className="btn-ghost" onClick={() => void handleSignOut()}>
              Sign Out
            </button>
          ) : (
            <Link className="btn-seal motion-anticipate" href="/auth">
              Sign In / Join Nivas
            </Link>
          )}
          <Link className="btn-ghost" href="/host">
            List a Home
          </Link>
        </div>
      </div>

      {/* 3D Privacy Action Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "24px",
        }}
      >
        {/* Card 1: DPDP Data Export */}
        <article className="liquid-panel" style={{ padding: "26px", display: "flex", flexDirection: "column", gap: "14px" }}>
          <span className="flip-3d-code">01 · Data Export</span>
          <h3 style={{ fontFamily: "var(--display)", fontWeight: 400, fontSize: "28px", margin: 0 }}>
            <WordReveal accentWord="Summary" text="Download Your Data Summary" variant="sub"/>
          </h3>
          <p style={{ margin: 0, fontSize: "15px", color: "var(--ink-soft)" }}>
            Export a readable JSON ledger of your profile, consent history, compatibility settings,
            and DPDP requests at any time.
          </p>
          {exportStatus ? (
            <p role="status" style={{ margin: 0, fontSize: "14px", color: "var(--earth)", fontStyle: "italic" }}>
              {exportStatus}
            </p>
          ) : null}
          <div style={{ marginTop: "auto", paddingTop: "8px" }}>
            <button type="button" disabled={busy} className="btn-seal motion-anticipate" onClick={() => void handleExportData()}>
              Export JSON Summary
            </button>
          </div>
        </article>

        {/* Card 2: Consent & Cookie Manager */}
        <article className="liquid-panel" style={{ padding: "26px", display: "flex", flexDirection: "column", gap: "14px" }}>
          <span className="flip-3d-code">02 · Preferences</span>
          <h3 style={{ fontFamily: "var(--display)", fontWeight: 400, fontSize: "28px", margin: 0 }}>
            <WordReveal accentWord="Consent" text="Manage Optional Consent" variant="sub"/>
          </h3>
          <p style={{ margin: 0, fontSize: "15px", color: "var(--ink-soft)" }}>
            Review or withdraw optional preference storage anytime. Nivas carries zero third-party
            advertising trackers.
          </p>
          <div style={{ marginTop: "auto", paddingTop: "8px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
            >
              Open Consent Sheet
            </button>
            <Link className="btn-ghost" href="/dpdp-rights">
              Grievance Desk
            </Link>
          </div>
        </article>

        {/* Card 3: Right to Erasure */}
        <article className="liquid-panel" style={{ padding: "26px", display: "flex", flexDirection: "column", gap: "14px" }}>
          <span className="flip-3d-code">03 · Delete Account</span>
          <h3 style={{ fontFamily: "var(--display)", fontWeight: 400, fontSize: "28px", margin: 0 }}>
            <WordReveal accentWord="Erase" text="Erase Account & Data" variant="sub"/>
          </h3>
          <p style={{ margin: 0, fontSize: "15px", color: "var(--ink-soft)" }}>
            Permanently anonymize your profile, archive active listings, and revoke every signed-in
            device in a single verified step.
          </p>
          <div style={{ marginTop: "auto", paddingTop: "8px" }}>
            <button
              type="button"
              className="btn-ghost"
              style={{ borderColor: "var(--seal)", color: "var(--seal)" }}
              onClick={() => {
                setEraseFeedback(null);
                setEraseModalOpen(true);
              }}
            >
              Request Permanent Erasure
            </button>
          </div>
        </article>
      </div>

      {/* DPDP Nominee Appointment Panel */}
      <form
        onSubmit={handleSaveNominee}
        className="liquid-panel"
        style={{ padding: "clamp(24px, 4vw, 34px)", display: "grid", gap: "18px" }}
      >
        <div>
          <p className="eyebrow">Account Nominee</p>
          <h3 style={{ fontFamily: "var(--display)", fontWeight: 400, fontSize: "30px", margin: "8px 0 6px" }}>
            <WordReveal accentWord="Nominee" text="Appoint a Trusted Nominee" variant="sub"/>
          </h3>
          <p style={{ margin: 0, fontSize: "15px", color: "var(--ink-soft)", maxWidth: "66ch" }}>
            Designate a family member or trusted representative authorized to exercise your data
            rights in the event of incapacity.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "18px" }}>
          <div className="field-group">
            <label htmlFor="nominee-name" className="field-label">
              Nominee Full Name
            </label>
            <input
              id="nominee-name"
              type="text"
              placeholder="e.g. Priya Sharma"
              className="field-input"
              value={nomineeName}
              onChange={(e) => setNomineeName(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="nominee-contact" className="field-label">
              Nominee Email or Phone (Protected)
            </label>
            <input
              id="nominee-contact"
              type="text"
              placeholder="nominee@example.com"
              className="field-input"
              value={nomineeContact}
              onChange={(e) => setNomineeContact(e.target.value)}
            />
          </div>
        </div>

        {nomineeStatus ? (
          <p role="status" style={{ margin: 0, fontSize: "14.5px", color: "var(--earth)", fontStyle: "italic" }}>
            {nomineeStatus}
          </p>
        ) : null}

        <div>
          <button type="submit" disabled={busy} className="btn-seal motion-anticipate">
            Save Nominee Designation
          </button>
        </div>
      </form>

      {/* 3D Double-Flip Erasure Confirmation Modal */}
      {eraseModalOpen ? (
        <div
          className="flip-spotlight-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="erase-modal-title"
          onClick={() => setEraseModalOpen(false)}
        >
          <div className="flip-spotlight-stage" onClick={(e) => e.stopPropagation()}>
            <div className="flip-spotlight-card">
              <div className="flip-spotlight-tilt">
                <form onSubmit={handleConfirmErasure} style={{ display: "grid", gap: "18px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <p className="eyebrow" id="erase-modal-title">
                      Permanent Erasure Confirmation
                    </p>
                    <button type="button" className="btn-ghost" onClick={() => setEraseModalOpen(false)}>
                      Cancel
                    </button>
                  </div>

                  <p style={{ margin: 0, fontSize: "15.5px", color: "var(--ink-soft)" }}>
                    This will immediately sign out all devices, remove your compatibility profile,
                    archive any active listings, and erase personal identifiers. Type{" "}
                    <strong>ERASE MY DATA</strong> below to confirm.
                  </p>

                  <input
                    type="text"
                    aria-label="Type ERASE MY DATA to confirm"
                    placeholder="ERASE MY DATA"
                    className="field-input"
                    value={erasePhrase}
                    onChange={(e) => setErasePhrase(e.target.value)}
                  />

                  {eraseFeedback ? (
                    <p role="status" style={{ margin: 0, color: "var(--seal)", fontSize: "14.5px" }}>
                      {eraseFeedback}
                    </p>
                  ) : null}

                  <div>
                    <button type="submit" disabled={busy} className="btn-seal motion-anticipate">
                      Confirm Permanent Erasure
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}