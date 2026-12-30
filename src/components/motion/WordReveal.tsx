"use client";

import { useEffect, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion/principles";

interface WordRevealProps {
  text: string;
  accentWord?: string;
  className?: string;
  variant?: "display" | "sub";
  tone?: "light" | "dark";
  nestedInButton?: boolean;
}

export function WordReveal({
  text,
  accentWord,
  className = "",
  variant = "display",
  tone = "light",
  nestedInButton = false,
}: WordRevealProps) {
  const [entered, setEntered] = useState(false);
  const [settled, setSettled] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [activeWave, setActiveWave] = useState<{ index: number; nonce: number } | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setEntered(true);
      setSettled(true);
      return;
    }

    setEntered(false);
    setSettled(false);
    const raf = window.requestAnimationFrame(() => setEntered(true));
    const wordCount = text.split(" ").length;
    const settleTimer = window.setTimeout(
      () => setSettled(true),
      Math.min(820, wordCount * 32 + 460)
    );

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(settleTimer);
    };
  }, [text]);

  const triggerWordBurst = (index: number) => {
    setActiveWave((prev) => ({
      index,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  };

  const words = text.split(" ");

  return (
    <span
      className={`word-reveal ${entered ? "is-in" : ""} ${settled ? "is-settled" : ""} ${variant === "sub" ? "is-sub" : ""} ${tone === "dark" ? "is-dark" : ""} ${className}`.trim()}
      onPointerLeave={() => setHoveredIndex(null)}
    >
      {words.map((word, index) => {
        const isAccent = accentWord && word.toLowerCase().includes(accentWord.toLowerCase());
        const hoverDist = hoveredIndex === null ? -1 : Math.abs(index - hoveredIndex);
        const hoverClass =
          hoverDist === 0
            ? "is-hover-peak"
            : hoverDist === 1
              ? "is-hover-near"
              : hoverDist === 2
                ? "is-hover-edge"
                : "";

        const clickDist = activeWave ? Math.abs(index - activeWave.index) : -1;
        const isDirectHit = activeWave !== null && clickDist === 0;
        const isNeighbor = activeWave !== null && (clickDist === 1 || clickDist === 2);

        return (
          <span key={`${word}-${index}`} className="word-mask">
            <span
              role={nestedInButton ? undefined : "button"}
              tabIndex={nestedInButton ? undefined : 0}
              aria-label={nestedInButton ? undefined : word}
              className={`word-item word-kinetic ${hoverClass} ${isDirectHit ? "is-burst" : ""} ${isNeighbor ? "is-ripple" : ""}`.trim()}
              style={
                {
                  transitionDelay: settled ? "0ms" : `${Math.min(index, 12) * 32}ms`,
                  "--wave-delay": `${Math.max(0, clickDist) * 52}ms`,
                } as React.CSSProperties
              }
              onPointerEnter={() => setHoveredIndex(index)}
              onClick={() => triggerWordBurst(index)}
              onKeyDown={
                nestedInButton
                  ? undefined
                  : (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        triggerWordBurst(index);
                      }
                    }
              }
            >
              <span
                key={isDirectHit || isNeighbor ? `pop-${activeWave?.nonce ?? 0}` : "rest"}
                className={`word-kinetic-inner ${isDirectHit ? "anim-word-flip" : ""} ${isNeighbor ? "anim-word-ripple" : ""}`.trim()}
              >
                {isAccent ? <em>{word}</em> : word}
              </span>
            </span>
            {index < words.length - 1 ? "\u00A0" : ""}
          </span>
        );
      })}
    </span>
  );
}