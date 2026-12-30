import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Clear usage rules, zero-brokerage conduct, and safety responsibilities on Nivas.",
};

export default function TermsPage() {
  return (
    <article className="container-narrow" style={{ paddingBlock: "clamp(40px, 7vh, 72px)" }}>
      <p className="eyebrow">Platform Usage Rules</p>
      <h1 className="display-h2" style={{ fontSize: "clamp(38px, 5vw, 62px)" }}>
        Terms of Service
      </h1>
      <p style={{ color: "var(--ink-faint)", fontFamily: "var(--sans)", fontSize: "12px", letterSpacing: "0.14em", textTransform: "uppercase" }}>
        Last Updated: December 2026 · Jurisdiction: India
      </p>

      <hr className="editorial-rule" style={{ margin: "28px 0 36px" }} />

      <section style={{ display: "grid", gap: "26px", fontSize: "17px", color: "var(--ink-soft)" }}>
        <div>
          <h2 style={{ fontFamily: "var(--display)", fontSize: "30px", color: "var(--ink)", margin: "0 0 8px", fontWeight: 400 }}>
            1. Honest Listings & Zero-Brokerage Conduct
          </h2>
          <p style={{ margin: 0 }}>
            Only verified property owners, authorized co-tenants, or approved housing managers may post
            listings. Undisclosed brokerage fees, misleading photographs, or bait-and-switch pricing
            result in immediate account suspension.
          </p>
        </div>

        <div>
          <h2 style={{ fontFamily: "var(--display)", fontSize: "30px", color: "var(--ink)", margin: "0 0 8px", fontWeight: 400 }}>
            2. Safety & Non-Harassment
          </h2>
          <p style={{ margin: 0 }}>
            Scraping user profiles, automated spam messaging, impersonation, or harassment on or off the
            platform is strictly prohibited. Always inspect a property in person and execute a stamped
            Leave & License or Rental Agreement before transferring a security deposit.
          </p>
        </div>

        <div>
          <h2 style={{ fontFamily: "var(--display)", fontSize: "30px", color: "var(--ink)", margin: "0 0 8px", fontWeight: 400 }}>
            3. Platform Role
          </h2>
          <p style={{ margin: 0 }}>
            Nivas provides verified discovery, compatibility matching, and encrypted communication tools.
            Final rental agreements are executed directly between property owners and tenants under
            applicable Indian state tenancy laws.
          </p>
        </div>
      </section>
    </article>
  );
}