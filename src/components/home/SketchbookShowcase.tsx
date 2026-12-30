"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { WordReveal } from "@/components/motion/WordReveal";
import { MOTION_TIMING_MS, prefersReducedMotion } from "@/lib/motion/principles";

interface SanctuarySpread {
  plate: string;
  city: string;
  neighbourhood: string;
  title: string;
  rentInr: string;
  depositRule: string;
  lifestyle: string;
  summary: string;
  trustBadges: readonly string[];
}

const SPREADS: readonly SanctuarySpread[] = [
  {
    plate: "01",
    city: "Bengaluru",
    neighbourhood: "Indiranagar 12th Main",
    title: "Sunlit Courtyard 2BHK — Quiet Work-From-Home Flatshare",
    rentInr: "₹24,500 / mo",
    depositRule: "2 months · Escrow-ready",
    lifestyle: "Early riser · Non-smoking · Vegetarian friendly",
    summary:
      "South-facing balcony overlooking rain trees, gigabit fibre line, and verified owner. Seeking one considerate flatmate.",
    trustBadges: ["Verified Owner", "No Brokerage", "Private Chat"],
  },
  {
    plate: "02",
    city: "Chandigarh / Mohali",
    neighbourhood: "Sector 17 & Phase 7 Belt",
    title: "Terrace Annex Studio — Walkable Green Avenue",
    rentInr: "₹16,800 / mo",
    depositRule: "1.5 months · Direct owner",
    lifestyle: "Calm evenings · Pet-friendly · Cyclist",
    summary:
      "Independent sunlit first-floor room with private verandah, rainwater-cooled stone flooring, and direct lease transparency without middlemen.",
    trustBadges: ["Verified Host", "Clear Terms", "No Brokerage"],
  },
  {
    plate: "03",
    city: "Mumbai",
    neighbourhood: "Bandra West · Pali Hill",
    title: "Art-Deco Verandah Flat — Shared Creative Residence",
    rentInr: "₹36,000 / mo",
    depositRule: "2 months · Standard Leave & License",
    lifestyle: "Design & tech · Neat common spaces",
    summary:
      "High ceilings, teak shutters, and quiet cross-ventilation five minutes from Carter Road. Matched on sleep rhythm, noise comfort, and shared-expense clarity.",
    trustBadges: ["Society NOC Checked", "Compatibility Scored", "Private Chat"],
  },
  {
    plate: "04",
    city: "Pune",
    neighbourhood: "Koregaon Park Lane 6",
    title: "Garden-Level 3BHK — Verified Student & Founder Co-Living",
    rentInr: "₹19,200 / mo",
    depositRule: "2 months · Zero hidden fees",
    lifestyle: "Focused weekdays · Shared Sunday cook-ins",
    summary:
      "Dedicated study nooks, backup power inverter, and verified co-tenants screened via consent-based DigiLocker checks with zero raw ID storage.",
    trustBadges: ["Verified Host", "No Brokerage", "Verified Flatmates"],
  },
];

export function SketchbookShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [turnDir, setTurnDir] = useState<"next" | "prev">("next");
  const [turnKey, setTurnKey] = useState(0);
  const [isTurning, setIsTurning] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const timerRef = useRef<number | null>(null);

  const current = SPREADS[activeIndex] ?? SPREADS[0]!;

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const triggerTurn = (nextIdx: number, dir: "next" | "prev") => {
    setTurnDir(dir);
    setActiveIndex(nextIdx);
    setTurnKey((prev) => prev + 1);
    setIsTurning(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setIsTurning(false), 580);
  };

  const stepPage = (delta: number) => {
    const nextIdx = (activeIndex + delta + SPREADS.length) % SPREADS.length;
    triggerTurn(nextIdx, delta >= 0 ? "next" : "prev");
  };

  const jumpToPage = (idx: number) => {
    if (idx === activeIndex) return;
    triggerTurn(idx, idx > activeIndex ? "next" : "prev");
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -ny * (MOTION_TIMING_MS.maxTiltDeg + 1.5),
      ry: nx * (MOTION_TIMING_MS.maxTiltDeg + 1.5),
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0 });

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") stepPage(1);
    if (event.key === "ArrowLeft") stepPage(-1);
  };

  return (
    <section id="sanctuaries" style={{ paddingTop: "clamp(28px, 5vh, 52px)" }}>
      <div className="container">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            flexWrap: "wrap",
            gap: "16px",
            marginBottom: "24px",
          }}
        >
          <div>
            <p className="eyebrow">Folio Preview · Curated Indian Sanctuaries</p>
            <h2 className="display-h2">
              <WordReveal
                text="Preview homes before you visit."
                accentWord="homes"
                variant="sub"
              />
            </h2>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <button type="button" className="btn-ghost motion-anticipate" onClick={() => stepPage(-1)} aria-label="Previous sanctuary folio">
              ← Prev
            </button>
            <span
              style={{
                fontFamily: "var(--sans)",
                fontSize: "12px",
                letterSpacing: "0.18em",
                color: "var(--ink-soft)",
                fontVariantNumeric: "tabular-nums",
                minWidth: "56px",
                textAlign: "center",
              }}
            >
              {current.plate} / 0{SPREADS.length}
            </span>
            <button type="button" className="btn-ghost motion-anticipate" onClick={() => stepPage(1)} aria-label="Next sanctuary folio">
              Next →
            </button>
          </div>
        </div>

        <div
          className={`folio-stage folio-book-shell ${isTurning ? "is-turning" : ""}`}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onPointerMove={handlePointerMove}
          onPointerLeave={resetTilt}
          aria-label="Interactive sanctuary ledger. Use left and right arrow keys to flip pages."
        >
          <div className="folio-cast-shadow" aria-hidden="true" />
          <article
            key={turnKey}
            className={`folio-card ${turnKey > 0 ? (turnDir === "next" ? "folio-page-flip-next" : "folio-page-flip-prev") : ""}`}
            style={{
              transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
            }}
          >
            <div className="folio-sheen" aria-hidden="true" />
            <div className="folio-grid">
              <div className="folio-spine">
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "12px" }}>
                    <span
                      style={{
                        fontFamily: "var(--sans)",
                        fontSize: "11px",
                        letterSpacing: "0.2em",
                        textTransform: "uppercase",
                        color: "var(--earth)",
                      }}
                    >
                      Plate {current.plate} · {current.city}
                    </span>
                    <span
                      style={{
                        fontFamily: "var(--sans)",
                        fontSize: "11px",
                        letterSpacing: "0.12em",
                        color: "var(--ink-faint)",
                        textTransform: "uppercase",
                      }}
                    >
                      {current.neighbourhood}
                    </span>
                  </div>

                  <h3
                    style={{
                      fontFamily: "var(--display)",
                      fontWeight: 400,
                      fontSize: "clamp(28px, 3.2vw, 40px)",
                      lineHeight: 1.08,
                      margin: "18px 0 0",
                    }}
                  >
                    <WordReveal text={current.title} variant="sub" />
                  </h3>

                  <p style={{ margin: "18px 0 0", fontSize: "17px", color: "var(--ink-soft)" }}>{current.summary}</p>
                </div>

                <div
                  style={{
                    marginTop: "28px",
                    paddingTop: "18px",
                    borderTop: "1px solid var(--hairline)",
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "10px",
                  }}
                >
                  {current.trustBadges.map((badge) => (
                    <span key={badge} className="liquid-tag">
                      {badge}
                    </span>
                  ))}
                </div>
              </div>

              <div className="folio-right">
                <div>
                  <p className="field-label" style={{ margin: 0 }}>
                    Monthly Contribution
                  </p>
                  <p
                    style={{
                      fontFamily: "var(--display)",
                      fontSize: "clamp(36px, 4vw, 52px)",
                      lineHeight: 1.05,
                      margin: "8px 0 0",
                    }}
                  >
                    <strong>{current.rentInr}</strong>
                  </p>
                  <p style={{ margin: "6px 0 0", fontSize: "14px", color: "var(--earth)" }}>{current.depositRule}</p>

                  <div style={{ marginTop: "28px", paddingTop: "18px", borderTop: "1px solid var(--hairline)" }}>
                    <p className="field-label" style={{ margin: 0 }}>
                      Flatmate Compatibility Profile
                    </p>
                    <p style={{ margin: "8px 0 0", fontSize: "16px", color: "var(--ink-soft)" }}>{current.lifestyle}</p>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: "24px",
                    padding: "16px",
                    borderRadius: "20px",
                    border: "1px dashed var(--hairline-strong)",
                    background: "rgba(236, 231, 220, 0.55)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "14px",
                  }}
                >
                  <div>
                    <span
                      style={{
                        display: "block",
                        fontFamily: "var(--sans)",
                        fontSize: "10px",
                        letterSpacing: "0.18em",
                        textTransform: "uppercase",
                        color: "var(--ink-faint)",
                      }}
                    >
                      Direct Actions
                    </span>
                    <div style={{ display: "flex", gap: "10px", marginTop: "8px", flexWrap: "wrap" }}>
                      <Link href="/sanctuaries" className="btn-seal">
                        Inspect All
                      </Link>
                      <Link href="/chat" className="btn-ghost">
                        Messages
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>

        {/* Editorial Plate Index with Staging the Focus */}
        <ul className="plate-list" aria-label="Select a sanctuary plate">
          {SPREADS.map((spread, idx) => (
            <li key={spread.plate}>
              <button
                type="button"
                className="plate-row"
                aria-current={idx === activeIndex ? "true" : undefined}
                onClick={() => jumpToPage(idx)}
              >
                <span className="plate-num">{spread.plate}</span>
                <span className="plate-title">{spread.neighbourhood}</span>
                <span className="plate-meta">
                  {spread.city} · {spread.rentInr}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}