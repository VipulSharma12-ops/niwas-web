"use client";

import dynamic from "next/dynamic";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type VisualMode = "classic" | "3d";

interface VisualModeContextValue {
  mode: VisualMode;
  reducedMotion: boolean;
  requestMode: (next: VisualMode) => void;
}

const MODE_STORAGE_KEY = "nivas_visual_mode_v1";
const NOTICE_STORAGE_KEY = "nivas_3d_notice_accepted_v1";

const LiquidCursorField = dynamic(
  () =>
    import("@/components/motion/LiquidCursorField").then(
      (mod) => mod.LiquidCursorField
    ),
  { ssr: false }
);

const VisualModeContext = createContext<VisualModeContextValue | null>(null);

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage write errors in strict privacy browsers.
  }
}

export function VisualModeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mode, setMode] = useState<VisualMode>("classic");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);

    const saved = readStorage(MODE_STORAGE_KEY);
    if (saved === "3d" && !mq.matches) {
      setMode("3d");
    }

    const onMotionChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
      if (event.matches) {
        setMode("classic");
      }
    };

    mq.addEventListener("change", onMotionChange);
    return () => mq.removeEventListener("change", onMotionChange);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.visualMode = mode;
  }, [mode]);

  useEffect(() => {
    if (!confirmOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConfirmOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmOpen]);

  const enable3d = useCallback(() => {
    writeStorage(NOTICE_STORAGE_KEY, "1");
    writeStorage(MODE_STORAGE_KEY, "3d");
    setMode("3d");
    setConfirmOpen(false);
  }, []);

  const requestMode = useCallback((next: VisualMode) => {
    if (next === "classic") {
      writeStorage(MODE_STORAGE_KEY, "classic");
      setMode("classic");
      setConfirmOpen(false);
      return;
    }

    if (readStorage(NOTICE_STORAGE_KEY) === "1") {
      writeStorage(MODE_STORAGE_KEY, "3d");
      setMode("3d");
      return;
    }

    setConfirmOpen(true);
  }, []);

  const contextValue = useMemo<VisualModeContextValue>(
    () => ({ mode, reducedMotion, requestMode }),
    [mode, reducedMotion, requestMode]
  );

  return (
    <VisualModeContext.Provider value={contextValue}>
      {mode === "3d" && !reducedMotion ? <LiquidCursorField /> : null}
      {children}

      {confirmOpen ? (
        <div
          className="vm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="vm-modal-title"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="vm-modal-card"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="eyebrow">Display Mode</p>
            <h2 id="vm-modal-title" className="vm-modal-title">
              Enable 3D Experience?
            </h2>
            <p className="vm-modal-copy">
              3D Mode turns on interactive card tilt, depth transitions, and the
              liquid cursor effect. A Wi-Fi or 5G connection is recommended for
              smooth performance. You can switch back to Classic anytime.
            </p>
            {reducedMotion ? (
              <p className="vm-modal-note">
                Your device has Reduced Motion enabled, so heavy animations will
                remain toned down automatically.
              </p>
            ) : null}
            <div className="vm-modal-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirmOpen(false)}
              >
                Stay on Classic
              </button>
              <button
                type="button"
                className="btn-seal"
                onClick={enable3d}
              >
                Enable 3D
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </VisualModeContext.Provider>
  );
}

export function useVisualMode(): VisualModeContextValue {
  const ctx = useContext(VisualModeContext);
  if (!ctx) {
    return {
      mode: "classic",
      reducedMotion: false,
      requestMode: () => undefined,
    };
  }
  return ctx;
}