"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useVisualMode } from "@/components/motion/VisualModeProvider";

const NAV_ITEMS = [
  { href: "/sanctuaries", label: "Sanctuaries" },
  { href: "/match", label: "Compatibility" },
  { href: "/chat", label: "Messages" },
  { href: "/host", label: "List Home" },
  { href: "/dashboard", label: "Vault" },
] as const;

const BRAND_LETTERS = ["N", "I", "V", "A", "S"] as const;

interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { mode, requestMode } = useVisualMode();
  const [scrolled, setScrolled] = useState(false);
  const [scrollRatio, setScrollRatio] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 18);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollRatio(Math.min(1, Math.max(0, y / maxScroll)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json().catch(() => ({}))) as { user?: SessionUser | null };
        return data.user ?? null;
      })
      .then((sessionUser) => {
        if (active) setUser(sessionUser);
      })
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      setMenuOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const firstName = user?.fullName?.trim().split(/\s+/)[0] || "Account";

  return (
    <>
      <header className={`site-header ${scrolled ? "is-scrolled" : ""}`}>
        <div className="container header-inner">
          <Link href="/" className="logo-medallion-wrap" aria-label="Nivas India Home">
            <span style={{ position: "relative", display: "inline-flex" }}>
              <span className="logo-orb-ring" aria-hidden="true" />
              <span className="logo-orb" aria-hidden="true">
                <span className="logo-orb-letter">N</span>
              </span>
            </span>

            {/* Reverse-vaporization (condensation) brand reveal directly under the shining N */}
            <span className="logo-condense-tray" aria-hidden="true">
              {BRAND_LETTERS.map((char, idx) => (
                <span
                  key={`${char}-${idx}`}
                  className="condense-char"
                  style={{ "--i": idx } as React.CSSProperties}
                >
                  {char}
                </span>
              ))}
              <span className="condense-dot" />
            </span>
          </Link>

          <nav className="nav-desktop" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="nav-link nav-roll"
                aria-current={pathname === item.href ? "page" : undefined}
              >
                <span className="nav-roll-primary">{item.label}</span>
                <span className="nav-roll-alt" aria-hidden="true">
                  {item.label}
                </span>
              </Link>
            ))}

            <div className="vm-toggle" role="group" aria-label="Display mode">
              <button
                type="button"
                className="vm-toggle-btn"
                aria-pressed={mode === "classic"}
                onClick={() => requestMode("classic")}
              >
                Classic
              </button>
              <button
                type="button"
                className="vm-toggle-btn"
                aria-pressed={mode === "3d"}
                onClick={() => requestMode("3d")}
              >
                3D
              </button>
            </div>

            {user ? (
              <div style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
                <Link
                  href="/dashboard"
                  className="btn-ghost motion-pill"
                  aria-current={pathname === "/dashboard" ? "page" : undefined}
                >
                  {firstName}
                </Link>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                  className="btn-seal motion-anticipate"
                >
                  {signingOut ? "Signing Out..." : "Sign Out"}
                </button>
              </div>
            ) : (
              <div style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
                <Link
                  href="/auth?mode=login"
                  className="btn-ghost motion-pill"
                  aria-current={pathname === "/auth" ? "page" : undefined}
                >
                  Log In
                </Link>
                <Link href="/auth?mode=register" className="btn-seal motion-anticipate">
                  Sign Up
                </Link>
              </div>
            )}
          </nav>

          <button
            type="button"
            className="menu-trigger"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? "Close" : "Menu"}
          </button>
        </div>

        <div
          className="header-scroll-rail"
          style={{ transform: `scaleX(${scrollRatio})` }}
          aria-hidden="true"
        />
      </header>

      {menuOpen ? (
        <div id="mobile-nav-drawer" className="mobile-drawer" role="dialog" aria-label="Mobile Navigation">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Link href="/" className="logo-medallion-wrap" onClick={() => setMenuOpen(false)}>
              <span className="logo-orb" aria-hidden="true">
                <span className="logo-orb-letter">N</span>
              </span>
              <span className="brand-word">Nivas</span>
            </Link>
            <button
              type="button"
              className="menu-trigger"
              style={{ display: "inline-flex" }}
              onClick={() => setMenuOpen(false)}
            >
              Close
            </button>
          </div>

          <nav style={{ display: "grid", gap: "18px", marginTop: "16px", fontSize: "24px", fontFamily: "var(--display)" }}>
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                style={{ paddingBottom: "12px", borderBottom: "1px solid var(--hairline)" }}
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/privacy"
              onClick={() => setMenuOpen(false)}
              style={{ paddingBottom: "12px", borderBottom: "1px solid var(--hairline)" }}
            >
              Privacy Notice
            </Link>
            <Link
              href="/dpdp-rights"
              onClick={() => setMenuOpen(false)}
              style={{ paddingBottom: "12px", borderBottom: "1px solid var(--hairline)" }}
            >
              Data Rights
            </Link>
          </nav>

          <div className="vm-toggle vm-toggle-mobile" role="group" aria-label="Display mode">
            <button
              type="button"
              className="vm-toggle-btn"
              aria-pressed={mode === "classic"}
              onClick={() => {
                requestMode("classic");
                setMenuOpen(false);
              }}
            >
              Classic
            </button>
            <button
              type="button"
              className="vm-toggle-btn"
              aria-pressed={mode === "3d"}
              onClick={() => {
                requestMode("3d");
                setMenuOpen(false);
              }}
            >
              3D Mode
            </button>
          </div>

          <div style={{ marginTop: "auto", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className="btn-ghost"
                  style={{ width: "100%", textAlign: "center" }}
                  onClick={() => setMenuOpen(false)}
                >
                  {firstName}
                </Link>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                  className="btn-seal"
                  style={{ width: "100%", textAlign: "center" }}
                >
                  {signingOut ? "Signing Out..." : "Sign Out"}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/auth?mode=login"
                  className="btn-ghost"
                  style={{ width: "100%", textAlign: "center" }}
                  onClick={() => setMenuOpen(false)}
                >
                  Log In
                </Link>
                <Link
                  href="/auth?mode=register"
                  className="btn-seal"
                  style={{ width: "100%", textAlign: "center" }}
                  onClick={() => setMenuOpen(false)}
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}