"use client";

import { useEffect, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion/principles";

const SESSION_FLAG = "nivas_intro_seen_v1";

export function CinemaPreloader() {
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) return;

    try {
      if (window.sessionStorage.getItem(SESSION_FLAG) === "1") {
        return;
      }
      window.sessionStorage.setItem(SESSION_FLAG, "1");
    } catch {
      // Proceed even if sessionStorage is restricted
    }

    setVisible(true);

    let rafId = 0;
    const start = performance.now();
    const duration = 760;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setProgress(Math.round(eased * 100));

      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setClosing(true);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    const hideTimer = window.setTimeout(() => setVisible(false), duration + 620);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`cinema-preloader ${closing ? "is-closing" : ""}`}
      aria-hidden="true"
    >
      <div className="cinema-preloader-inner">
        <div className="cinema-seal-stamp">N</div>
        <p className="cinema-kicker">NIVAS</p>
        <div className="cinema-bar">
          <span style={{ transform: `scaleX(${progress / 100})` }} />
        </div>
        <div className="cinema-meta">
          <span>Preparing Sanctuary Folio</span>
          <b>{String(progress).padStart(3, "0")}%</b>
        </div>
      </div>
    </div>
  );
}