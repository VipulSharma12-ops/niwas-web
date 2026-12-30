import Link from "next/link";
import { SketchbookShowcase } from "@/components/home/SketchbookShowcase";
import { FlipDetailDeck, type FlipDetailItem } from "@/components/motion/FlipDetailDeck";
import { Reveal } from "@/components/motion/Reveal";
import { WordReveal } from "@/components/motion/WordReveal";

const ARCHITECTURE_CARDS: readonly FlipDetailItem[] = [
  {
    id: "zero-brokerage",
    code: "01",
    tag: "Direct Owner",
    title: "Verified Listings",
    summary:
      "Every listing requires verifiable ownership or society documentation before publishing. No recycled broker photos or hidden commissions.",
    deepDetails: [
      "Every listing stays commission-free.",
      "Homes go through owner verification before going live.",
      "Transparent security deposit terms disclosed upfront before any visit.",
    ],
    metricLabel: "Broker Commission",
    metricValue: "₹0 Always",
    ctaLabel: "Browse Verified Homes",
    ctaHref: "/sanctuaries",
  },
  {
    id: "e2ee-chat",
    code: "02",
    tag: "Private Messaging",
    title: "End-to-End Encrypted Chat",
    summary:
      "Direct flatmate and owner conversations stay locked on your device so private phone numbers and rental negotiations never sit in plaintext.",
    deepDetails: [
      "Messages are end-to-end encrypted on your device.",
      "Private keys remain non-extractable inside your browser security boundary.",
      "Automatic tamper detection rejects altered payloads in transit.",
    ],
    metricLabel: "Server Plaintext",
    metricValue: "0 Bytes",
    ctaLabel: "Open Private Messages",
    ctaHref: "/chat",
  },
  {
    id: "dpdp-native",
    code: "03",
    tag: "Privacy First",
    title: "Privacy By Architecture",
    summary:
      "Explicit opt-in consent, strict purpose limitation, one-click data export and erasure, and clear Grievance Officer accountability.",
    deepDetails: [
      "Zero pre-ticked optional consent boxes and zero third-party ad trackers.",
      "Dedicated Data Principal Rights portal for summary, correction, erasure, and nominees.",
      "Raw IP addresses and government IDs are never stored in plaintext.",
    ],
    metricLabel: "Third-Party Trackers",
    metricValue: "Zero",
    ctaLabel: "Privacy Settings",
    ctaHref: "/dpdp-rights",
  },
  {
    id: "compatibility",
    code: "04",
    tag: "Transparent Scoring",
    title: "Compatibility Over Noise",
    summary:
      "Match on daily sleep rhythm, cleanliness, dietary kitchen comfort, and guest preferences—never pay-to-boost algorithms.",
    deepDetails: [
      "Deterministic 0–100 compatibility scoring across 8 daily-living dimensions.",
      "Every match explains the exact reasons behind your household fit score.",
      "Built for Indian flatshares: WFH quiet hours, veg/flexible kitchens, and pet policies.",
    ],
    metricLabel: "Fit Dimensions",
    metricValue: "8 Verified Signals",
    ctaLabel: "Score My Compatibility",
    ctaHref: "/match",
  },
];

export default function HomePage() {
  return (
    <>
      {/* Editorial Hero */}
      <section style={{ padding: "clamp(48px, 9vh, 96px) 0 clamp(32px, 5vh, 56px)" }}>
        <div className="container">
          <Reveal index={0}>
            <p className="eyebrow">Volume I · Bengaluru · Chandigarh · Mumbai · Pune</p>
          </Reveal>

          <h1 className="display-hero">
            <WordReveal
              text="Quiet, verified homes for people who value who they live with."
              accentWord="value"
            />
          </h1>

          <Reveal index={2}>
            <p className="lede">
              Nivas replaces frantic broker calls and unverified listings with a curated residential
              platform—built for India with encrypted messaging, compatibility scoring, and full privacy control.
            </p>
          </Reveal>

          <Reveal index={3}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", marginTop: "32px" }}>
              <Link href="/sanctuaries" className="btn-seal motion-anticipate">
                Explore Sanctuaries
              </Link>
              <Link href="/match" className="btn-ghost">
                Score Flatmate Fit
              </Link>
            </div>
          </Reveal>

          <Reveal index={4}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "18px",
                marginTop: "clamp(42px, 6vh, 68px)",
              }}
            >
              <div className="stat-pill-card">
                <strong style={{ display: "block", fontFamily: "var(--display)", fontSize: "36px", fontWeight: 400 }}>
                  0%
                </strong>
                <span className="field-label">Brokerage</span>
              </div>
              <div className="stat-pill-card">
                <strong style={{ display: "block", fontFamily: "var(--display)", fontSize: "36px", fontWeight: 400 }}>
                  E2EE
                </strong>
                <span className="field-label">Private Flatmate Chat</span>
              </div>
              <div className="stat-pill-card">
                <strong style={{ display: "block", fontFamily: "var(--display)", fontSize: "36px", fontWeight: 400 }}>
                  DPDP
                </strong>
                <span className="field-label">India 2023 Native</span>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <div className="container">
        <hr className="editorial-rule" />
      </div>

      {/* Interactive 3D Sketchbook Sanctuary Showcase */}
      <SketchbookShowcase />

      <div className="container">
        <hr className="editorial-rule" />
      </div>

      {/* Dynamic 3D Double-Flip Detail Cards */}
      <section id="architecture">
        <div className="container">
          <Reveal index={0}>
            <p className="eyebrow">How Nivas Works</p>
            <h2 className="display-h2">
              <WordReveal text="Built like a vault, felt like linen paper." accentWord="linen" />
            </h2>
          </Reveal>

          <FlipDetailDeck items={ARCHITECTURE_CARDS} />
        </div>
      </section>

      <div className="container">
        <hr className="editorial-rule" />
      </div>

      {/* Final Callout */}
      <section id="early-access">
        <div className="container-narrow" style={{ textAlign: "center" }}>
          <Reveal index={0}>
            <p className="eyebrow" style={{ justifyContent: "center" }}>
              Verified Homes
            </p>
            <h2 className="display-h2">
              <WordReveal text="Find a home that fits the way you actually live." accentWord="actually" />
            </h2>
            <p className="lede" style={{ marginInline: "auto" }}>
              Browse verified Indian rentals with transparent deposits, score your flatmate
              compatibility in under a minute, and speak directly with owners.
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: "14px", flexWrap: "wrap", marginTop: "28px" }}>
              <Link href="/sanctuaries" className="btn-seal motion-anticipate">
                Explore Sanctuaries
              </Link>
              <Link href="/chat" className="btn-ghost">
                Open Private Messages
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}