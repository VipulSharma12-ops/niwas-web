"use client";

import { useEffect, useState } from "react";

interface NivasLoaderProps {
  visible?: boolean;
  label?: string;
  /** Delay before showing (ms). Use 0 for upload/delete actions, ~180 for slow network fetches. */
  delayMs?: number;
}

export function NivasLoader({
  visible = true,
  label = "Loading...",
  delayMs = 0,
}: NivasLoaderProps) {
  const [rendered, setRendered] = useState(visible && delayMs === 0);

  useEffect(() => {
    if (!visible) {
      setRendered(false);
      return;
    }

    if (delayMs <= 0) {
      setRendered(true);
      return;
    }

    const timer = window.setTimeout(() => setRendered(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [visible, delayMs]);

  if (!rendered) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 180,
        display: "grid",
        placeItems: "center",
        background: "rgba(236, 231, 220, 0.66)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        userSelect: "none",
      }}
    >
      <div
        style={{
          display: "grid",
          justifyItems: "center",
          gap: "12px",
        }}
      >
        <svg
          viewBox="0 0 220 220"
          fill="none"
          aria-hidden="true"
          style={{
            width: "clamp(82px, 15vw, 102px)",
            height: "clamp(82px, 15vw, 102px)",
            overflow: "visible",
            filter: "drop-shadow(0 10px 20px rgba(43, 39, 33, 0.14))",
          }}
        >
          {/* Layer 1: Outer Ring — Continuous Clockwise */}
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 110 110"
              to="360 110 110"
              dur="2.2s"
              repeatCount="indefinite"
            />
            <circle
              cx="110"
              cy="110"
              r="96"
              stroke="rgba(43, 39, 33, 0.14)"
              strokeWidth="1.5"
            />
            <circle
              cx="110"
              cy="110"
              r="96"
              stroke="#9d382c"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray="150 455"
            />
            <circle
              cx="110"
              cy="110"
              r="96"
              stroke="#9a6a3e"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="55 550"
              strokeDashoffset="-300"
            />
          </g>

          {/* Layer 2: Middle Ring — Continuous Anti-Clockwise */}
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="360 110 110"
              to="0 110 110"
              dur="1.6s"
              repeatCount="indefinite"
            />
            <circle
              cx="110"
              cy="110"
              r="74"
              stroke="rgba(43, 39, 33, 0.16)"
              strokeWidth="1.4"
            />
            <circle
              cx="110"
              cy="110"
              r="74"
              stroke="#2b2721"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray="125 340"
            />
            <circle
              cx="110"
              cy="110"
              r="67"
              stroke="#9d382c"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeDasharray="3 10"
              strokeOpacity="0.85"
            />
          </g>

          {/* Layer 3: Inner Orbit — Continuous Clockwise */}
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 110 110"
              to="360 110 110"
              dur="1.15s"
              repeatCount="indefinite"
            />
            <circle
              cx="110"
              cy="110"
              r="52"
              stroke="rgba(154, 106, 62, 0.24)"
              strokeWidth="1.2"
            />
            <circle
              cx="110"
              cy="110"
              r="52"
              stroke="#9d382c"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray="88 240"
            />
            <circle
              cx="110"
              cy="110"
              r="52"
              stroke="#9a6a3e"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="38 290"
              strokeDashoffset="-170"
            />
          </g>

          {/* Center Vermilion Seal + Rotating Filigree */}
          <g>
            <circle cx="110" cy="110" r="34" fill="#9d382c" />
            <g>
              <animateTransform
                attributeName="transform"
                type="rotate"
                from="360 110 110"
                to="0 110 110"
                dur="3s"
                repeatCount="indefinite"
              />
              <circle
                cx="110"
                cy="110"
                r="28.5"
                stroke="#faf2e3"
                strokeWidth="1.3"
                strokeOpacity="0.82"
                strokeDasharray="10 6"
              />
            </g>
            <text
              x="110"
              y="119"
              textAnchor="middle"
              fill="#faf2e3"
              fontFamily="var(--display), Georgia, serif"
              fontSize="28"
              fontWeight="400"
              letterSpacing="0.02em"
            >
              N
            </text>
          </g>
        </svg>

        {label ? (
          <span
            style={{
              fontFamily: "var(--sans)",
              fontSize: "10.5px",
              fontWeight: 500,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: "var(--ink)",
              opacity: 0.8,
            }}
          >
            {label}
          </span>
        ) : null}
      </div>
    </div>
  );
}