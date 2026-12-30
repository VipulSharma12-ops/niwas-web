export const MOTION_CURVES = {
  /** Primary editorial deceleration (slow-out) */
  editorial: "cubic-bezier(0.22, 1, 0.36, 1)",
  /** Tactile paper settle (follow-through without bounce) */
  settle: "cubic-bezier(0.2, 0.75, 0.2, 1)",
  /** Anticipation micro-pull for buttons and interactive plates */
  anticipation: "cubic-bezier(0.36, 0, 0.66, -0.56)",
} as const;

export const MOTION_TIMING_MS = {
  micro: 160,
  standard: 340,
  reveal: 720,
  staggerStep: 85,
  maxTiltDeg: 3.5,
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function getStaggerDelayMs(index: number): number {
  return Math.min(index, 6) * MOTION_TIMING_MS.staggerStep;
}