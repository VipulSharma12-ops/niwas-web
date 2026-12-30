"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { WordReveal } from "@/components/motion/WordReveal";
import { prefersReducedMotion } from "@/lib/motion/principles";

export interface FlipDetailItem {
  id: string;
  code: string;
  tag: string;
  title: string;
  summary: string;
  deepDetails: readonly string[];
  metricLabel: string;
  metricValue: string;
  ctaLabel: string;
  ctaHref: string;
}

interface FlipDetailDeckProps {
  items: readonly FlipDetailItem[];
}

export function FlipDetailDeck({ items }: FlipDetailDeckProps) {
  const [expanded, setExpanded] = useState<FlipDetailItem | null>(null);
  const [modalTilt, setModalTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [expanded]);

  const handleCardPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 14;
    const ry = (px - 0.5) * 16;
    el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    el.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
  };

  const handleCardPointerLeave = (event: React.PointerEvent<HTMLButtonElement>) => {
    const el = event.currentTarget;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--gx", "50%");
    el.style.setProperty("--gy", "50%");
  };

  const handleModalMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    setModalTilt({
      rx: (0.5 - py) * 7,
      ry: (px - 0.5) * 8,
      gx: px * 100,
      gy: py * 100,
    });
  };

  return (
    <>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(255px, 1fr))",
          gap: "24px",
          marginTop: "36px",
        }}
      >
        {items.map((item, idx) => (
          <div key={item.id} className="flip-3d-slot" style={{ animationDelay: `${idx * 80}ms` }}>
            <button
              type="button"
              className="flip-3d-card"
              onClick={() => {
                setModalTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
                setExpanded(item);
              }}
              onPointerMove={handleCardPointerMove}
              onPointerLeave={handleCardPointerLeave}
              aria-label={`Inspect ${item.title}`}
            >
              <span className="flip-3d-glare" aria-hidden="true" />
              <div className="flip-3d-body">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                  <span className="flip-3d-code">{item.code}</span>
                  <span className="flip-3d-tag">{item.tag}</span>
                </div>

                <h3
                  style={{
                    fontFamily: "var(--display)",
                    fontWeight: 400,
                    fontSize: "29px",
                    lineHeight: 1.12,
                    margin: "16px 0 10px",
                    textAlign: "left",
                  }}
                >
                  <WordReveal text={item.title} variant="sub" nestedInButton />
                </h3>

                <p style={{ margin: 0, fontSize: "15.5px", color: "var(--ink-soft)", textAlign: "left", lineHeight: 1.58 }}>
                  {item.summary}
                </p>

                <div className="flip-3d-footer">
                  <div>
                    <span className="field-label" style={{ display: "block", fontSize: "9.5px" }}>
                      {item.metricLabel}
                    </span>
                    <strong style={{ fontFamily: "var(--display)", fontSize: "22px", fontWeight: 400, color: "var(--ink)" }}>
                      {item.metricValue}
                    </strong>
                  </div>
                  <span className="flip-3d-cue">View →</span>
                </div>
              </div>
            </button>
          </div>
        ))}
      </div>

      {/* Double-Flipping Expanded 3D Spotlight Modal */}
      {expanded ? (
        <div
          className="flip-spotlight-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="flip-spotlight-title"
          onClick={() => setExpanded(null)}
        >
          <div className="flip-spotlight-stage" onClick={(e) => e.stopPropagation()}>
            <div
              key={expanded.id}
              className="flip-spotlight-card"
              onPointerMove={handleModalMove}
              onPointerLeave={() => setModalTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
            >
              <div
                className="flip-spotlight-tilt"
                style={
                  {
                    transform: `rotateX(${modalTilt.rx.toFixed(2)}deg) rotateY(${modalTilt.ry.toFixed(2)}deg)`,
                    "--gx": `${modalTilt.gx.toFixed(1)}%`,
                    "--gy": `${modalTilt.gy.toFixed(1)}%`,
                  } as React.CSSProperties
                }
              >
                <span className="flip-3d-glare" aria-hidden="true" />
                <div style={{ position: "relative", zIndex: 2, display: "grid", gap: "20px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                    <span className="eyebrow">
                      {expanded.code} · {expanded.tag}
                    </span>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => setExpanded(null)}
                      style={{ padding: "8px 16px" }}
                    >
                      Fold Back
                    </button>
                  </div>

                  <div>
                    <h3
                      id="flip-spotlight-title"
                      style={{
                        fontFamily: "var(--display)",
                        fontWeight: 400,
                        fontSize: "clamp(32px, 4vw, 48px)",
                        lineHeight: 1.04,
                        margin: "0 0 12px",
                      }}
                    >
                      <WordReveal text={expanded.title} variant="sub" />
                    </h3>
                    <p style={{ margin: 0, fontSize: "17px", color: "var(--ink-soft)", lineHeight: 1.62 }}>
                      {expanded.summary}
                    </p>
                  </div>

                  <div
                    style={{
                      padding: "18px 20px",
                      borderRadius: "18px",
                      background: "rgba(236, 231, 220, 0.72)",
                      border: "1px solid var(--hairline)",
                      display: "grid",
                      gap: "10px",
                    }}
                  >
                    <span className="field-label">Inside This Standard</span>
                    <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "8px", fontSize: "15.5px", color: "var(--ink)" }}>
                      {expanded.deepDetails.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "16px",
                      paddingTop: "8px",
                      borderTop: "1px solid var(--hairline)",
                    }}
                  >
                    <div>
                      <span className="field-label" style={{ display: "block" }}>
                        {expanded.metricLabel}
                      </span>
                      <strong style={{ fontFamily: "var(--display)", fontSize: "30px", fontWeight: 400, color: "var(--seal)" }}>
                        {expanded.metricValue}
                      </strong>
                    </div>

                    <Link
                      href={expanded.ctaHref}
                      className="btn-seal motion-anticipate"
                      onClick={() => setExpanded(null)}
                    >
                      {expanded.ctaLabel}
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}