"use client";

import Image from "next/image";
import Link from "next/link";
import { NivasLoader } from "@/components/motion/NivasLoader";
import { useEffect, useMemo, useState } from "react";
import { ROOM_TYPE_LABELS, type SanctuaryItem } from "@/lib/data/sanctuaries";
import { WordReveal } from "@/components/motion/WordReveal";
import {
  scoreSanctuaryMatches,
  type CompatibilityInput,
  type ScoredSanctuaryMatch,
} from "@/lib/matching/compatibility";
import { prefersReducedMotion } from "@/lib/motion/principles";

const CITY_OPTIONS = ["Any", "Bengaluru", "Chandigarh", "Mumbai", "Pune", "Delhi NCR", "Hyderabad"] as const;

const SLEEP_OPTIONS = [
  { id: "early", title: "Early Riser", sub: "Quiet by 10:30 PM" },
  { id: "balanced", title: "Balanced", sub: "11:30 PM – 7:30 AM" },
  { id: "night_owl", title: "Night Owl", sub: "Late creative focus" },
] as const;

const SMOKING_OPTIONS = [
  { id: "non_smoking", title: "Non-Smoking", sub: "100% smoke-free home" },
  { id: "balcony_only", title: "Balcony Only", sub: "Outdoor terrace only" },
  { id: "flexible", title: "Flexible", sub: "No strict restriction" },
] as const;

const DIET_OPTIONS = [
  { id: "vegetarian", title: "Vegetarian", sub: "Veg kitchen harmony" },
  { id: "eggetarian", title: "Eggetarian", sub: "Veg + eggs welcome" },
  { id: "flexible", title: "All Cuisines", sub: "Open shared kitchen" },
] as const;

const GUEST_OPTIONS = [
  { id: "quiet", title: "Quiet Sanctuary", sub: "Rare visitors, calm" },
  { id: "occasional", title: "Occasional", sub: "Friends with heads-up" },
  { id: "social", title: "Social Weekends", sub: "Warm lively dinners" },
] as const;

const WORK_OPTIONS = [
  { id: "wfh", title: "Work From Home", sub: "Quiet desk & fibre" },
  { id: "hybrid", title: "Hybrid", sub: "2–3 days office" },
  { id: "office_or_campus", title: "Office / Campus", sub: "Out most weekdays" },
] as const;

const CLEAN_LABELS = ["Relaxed", "Casual", "Tidy", "Crisp", "Spotless"] as const;

function computeRadarPoints(values: readonly number[], cx = 120, cy = 120, maxR = 82): string {
  const count = values.length;
  return values
    .map((val, idx) => {
      const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
      const r = maxR * Math.max(0.18, Math.min(1, val));
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function CompatibilityStudio() {
  const [sleepRhythm, setSleepRhythm] = useState<CompatibilityInput["sleepRhythm"]>("early");
  const [cleanliness, setCleanliness] = useState<number>(4);
  const [smokingPolicy, setSmokingPolicy] = useState<CompatibilityInput["smokingPolicy"]>("non_smoking");
  const [dietaryPref, setDietaryPref] = useState<CompatibilityInput["dietaryPref"]>("vegetarian");
  const [guestPolicy, setGuestPolicy] = useState<CompatibilityInput["guestPolicy"]>("quiet");
  const [workMode, setWorkMode] = useState<CompatibilityInput["workMode"]>("wfh");
  const [petFriendly, setPetFriendly] = useState<boolean>(false);
  const [budgetMinInr, setBudgetMinInr] = useState<number>(14000);
  const [budgetMaxInr, setBudgetMaxInr] = useState<number>(28000);
  const [preferredCity, setPreferredCity] = useState<string>("Any");

  const [catalog, setCatalog] = useState<SanctuaryItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [serverMatches, setServerMatches] = useState<ScoredSanctuaryMatch[] | null>(null);
  const [deckNonce, setDeckNonce] = useState(0);
  const [radarTilt, setRadarTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [selectedMatch, setSelectedMatch] = useState<ScoredSanctuaryMatch | null>(null);
  const [modalTilt, setModalTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  // Hydrate saved user lifestyle profile + live PostgreSQL catalog on mount
  useEffect(() => {
    const controller = new AbortController();
    setLoadingCatalog(true);
    setCatalogError(null);

    fetch("/api/compatibility", { signal: controller.signal, cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          profile?: CompatibilityInput | null;
          catalog?: SanctuaryItem[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Unable to load live sanctuaries.");
        }
        setCatalog(Array.isArray(data.catalog) ? data.catalog : []);

        if (data.profile) {
          setSleepRhythm(data.profile.sleepRhythm);
          setCleanliness(data.profile.cleanliness);
          setSmokingPolicy(data.profile.smokingPolicy);
          setDietaryPref(data.profile.dietaryPref);
          setGuestPolicy(data.profile.guestPolicy);
          setWorkMode(data.profile.workMode);
          setPetFriendly(data.profile.petFriendly);
          setBudgetMinInr(data.profile.budgetMinInr);
          setBudgetMaxInr(data.profile.budgetMaxInr);
          const firstCity = data.profile.preferredCities?.[0];
          if (firstCity && (CITY_OPTIONS as readonly string[]).includes(firstCity)) {
            setPreferredCity(firstCity);
          }
          setSyncNotice("Loaded your saved lifestyle profile from Nivas Vault.");
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setCatalogError(err instanceof Error ? err.message : "Unable to load live sanctuaries.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingCatalog(false);
        }
      });

    return () => controller.abort();
  }, []);

  const currentInput: CompatibilityInput = useMemo(
    () => ({
      sleepRhythm,
      cleanliness,
      smokingPolicy,
      dietaryPref,
      guestPolicy,
      workMode,
      petFriendly,
      budgetMinInr,
      budgetMaxInr: Math.max(budgetMinInr, budgetMaxInr),
      preferredCities: preferredCity === "Any" ? [] : [preferredCity],
    }),
    [
      sleepRhythm,
      cleanliness,
      smokingPolicy,
      dietaryPref,
      guestPolicy,
      workMode,
      petFriendly,
      budgetMinInr,
      budgetMaxInr,
      preferredCity,
    ]
  );

  // Instant 60fps local ranking against the live PostgreSQL catalog
  const liveMatches = useMemo(
    () => (catalog.length > 0 ? scoreSanctuaryMatches(currentInput, catalog) : []),
    [currentInput, catalog]
  );
  const displayedMatches = serverMatches ?? liveMatches;
  const topMatch = displayedMatches[0];

  // Clear stale server override when user adjusts preferences so preview stays live
  useEffect(() => {
    setServerMatches(null);
  }, [currentInput]);

  useEffect(() => {
    if (!selectedMatch) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedMatch(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedMatch]);

  // 5-Axis Lifestyle Harmonic Radar values (0.2 - 1.0)
  const radarAxes = useMemo(() => {
    const quietness = guestPolicy === "quiet" ? 0.96 : guestPolicy === "occasional" ? 0.64 : 0.34;
    const cleanScore = cleanliness / 5;
    const earlyScore = sleepRhythm === "early" ? 0.96 : sleepRhythm === "balanced" ? 0.66 : 0.35;
    const budgetFlex = Math.min(1, Math.max(0.28, (budgetMaxInr - 10000) / 35000));
    const homePresence = workMode === "wfh" ? 0.95 : workMode === "hybrid" ? 0.66 : 0.36;
    return [quietness, cleanScore, earlyScore, budgetFlex, homePresence] as const;
  }, [guestPolicy, cleanliness, sleepRhythm, budgetMaxInr, workMode]);

  const radarPolygon = useMemo(() => computeRadarPoints(radarAxes), [radarAxes]);
  const topScore = topMatch?.score ?? 0;
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - topScore / 100);

  const handleRadarMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    setRadarTilt({
      rx: (0.5 - py) * 10,
      ry: (px - 0.5) * 12,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const handleCardMove = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    el.style.setProperty("--rx", `${((0.5 - py) * 11).toFixed(2)}deg`);
    el.style.setProperty("--ry", `${((px - 0.5) * 13).toFixed(2)}deg`);
    el.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
  };

  const handleCardLeave = (event: React.PointerEvent<HTMLElement>) => {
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
      rx: (0.5 - py) * 6,
      ry: (px - 0.5) * 7,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const handleSyncRankedDeck = async () => {
    setSyncing(true);
    setSyncNotice(null);

    try {
      const response = await fetch("/api/compatibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(currentInput),
      });

      const data = (await response.json().catch(() => ({}))) as {
        matches?: ScoredSanctuaryMatch[];
        persisted?: boolean;
        error?: string;
      };

      if (response.ok && data.matches) {
        setServerMatches(data.matches);
        setDeckNonce((n) => n + 1);
        setSyncNotice(
          data.persisted
            ? "Profile saved to your account and live sanctuary deck refreshed."
            : "Compatibility deck synchronized across all live verified sanctuaries."
        );
      } else {
        setSyncNotice(data.error || "Unable to sync profile right now.");
      }
    } catch {
      setDeckNonce((n) => n + 1);
      setSyncNotice("Network issue — showing live local ranking.");
    } finally {
      setSyncing(false);
      document.getElementById("ranked-matches-deck")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  return (
    <div style={{ display: "grid", gap: "44px" }}>
      <NivasLoader
        visible={syncing}
        label="Scoring Matches..."
        delayMs={120}
      />
      {/* Top Split: Tactile 3D Controls (Left) + Live Morphing 3D Radar Glance (Right) */}
      <div className="compat-shell">
        <div className="depth-stage">
          <div className="depth-cast ambient" aria-hidden="true" />
          <div className="depth-cast contact" aria-hidden="true" />

          <div className="compat-control-deck">
            {/* City Selection Pills */}
            <div className="compat-group">
              <div className="compat-group-head">
                <span className="field-label">01 · Preferred City</span>
                <span className="compat-group-value">{preferredCity}</span>
              </div>
              <div className="city-pill-row">
                {CITY_OPTIONS.map((cityName) => (
                  <button
                    key={cityName}
                    type="button"
                    aria-pressed={preferredCity === cityName}
                    className="city-pill"
                    onClick={() => setPreferredCity(cityName)}
                  >
                    {cityName}
                  </button>
                ))}
              </div>
            </div>

            {/* Sleep Rhythm Tiles */}
            <div className="compat-group">
              <div className="compat-group-head">
                <span className="field-label">02 · Sleep & Quiet-Hours Rhythm</span>
              </div>
              <div className="tile-row">
                {SLEEP_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={sleepRhythm === opt.id}
                    className="tactile-tile"
                    onClick={() => setSleepRhythm(opt.id)}
                  >
                    <span className="tactile-tile-title">{opt.title}</span>
                    <span className="tactile-tile-sub">{opt.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Cleanliness Tactile Orbs */}
            <div className="compat-group">
              <div className="compat-group-head">
                <span className="field-label">03 · Shared Space Cleanliness</span>
                <span className="compat-group-value">
                  {cleanliness}/5 · {CLEAN_LABELS[cleanliness - 1]}
                </span>
              </div>
              <div className="clean-orb-track" role="group" aria-label="Cleanliness level 1 to 5">
                {[1, 2, 3, 4, 5].map((level) => (
                  <button
                    key={level}
                    type="button"
                    className={`clean-orb ${level === cleanliness ? "is-active" : level < cleanliness ? "is-filled" : ""}`}
                    aria-pressed={level === cleanliness}
                    onClick={() => setCleanliness(level)}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            {/* Smoking & Kitchen Preferences */}
            <div className="compat-group">
              <div className="compat-group-head">
                <span className="field-label">04 · Smoking Boundary</span>
              </div>
              <div className="tile-row">
                {SMOKING_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={smokingPolicy === opt.id}
                    className="tactile-tile"
                    onClick={() => setSmokingPolicy(opt.id)}
                  >
                    <span className="tactile-tile-title">{opt.title}</span>
                    <span className="tactile-tile-sub">{opt.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="compat-group">
              <div className="compat-group-head">
                <span className="field-label">05 · Kitchen & Dietary Harmony</span>
              </div>
              <div className="tile-row">
                {DIET_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={dietaryPref === opt.id}
                    className="tactile-tile"
                    onClick={() => setDietaryPref(opt.id)}
                  >
                    <span className="tactile-tile-title">{opt.title}</span>
                    <span className="tactile-tile-sub">{opt.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Guest Comfort & Work Mode */}
            <div className="compat-group">
              <div className="compat-group-head">
                <span className="field-label">06 · Guests & Social Energy</span>
              </div>
              <div className="tile-row">
                {GUEST_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={guestPolicy === opt.id}
                    className="tactile-tile"
                    onClick={() => setGuestPolicy(opt.id)}
                  >
                    <span className="tactile-tile-title">{opt.title}</span>
                    <span className="tactile-tile-sub">{opt.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="compat-group">
              <div className="compat-group-head">
                <span className="field-label">07 · Daily Work Schedule</span>
              </div>
              <div className="tile-row">
                {WORK_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={workMode === opt.id}
                    className="tactile-tile"
                    onClick={() => setWorkMode(opt.id)}
                  >
                    <span className="tactile-tile-title">{opt.title}</span>
                    <span className="tactile-tile-sub">{opt.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Monthly Rent Range + Pet Toggle */}
            <div className="compat-group">
              <div className="compat-group-head">
                <span className="field-label">08 · Monthly Rent Comfort</span>
                <span className="compat-group-value">
                  ₹{budgetMinInr.toLocaleString("en-IN")} – ₹{budgetMaxInr.toLocaleString("en-IN")}
                </span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "18px", paddingTop: "4px" }}>
                <div>
                  <span style={{ display: "block", fontSize: "12px", color: "var(--ink-faint)", marginBottom: "8px" }}>
                    Floor: ₹{budgetMinInr.toLocaleString("en-IN")}
                  </span>
                  <input
                    type="range"
                    min={8000}
                    max={40000}
                    step={1000}
                    className="liquid-range"
                    value={budgetMinInr}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setBudgetMinInr(v);
                      if (v > budgetMaxInr) setBudgetMaxInr(v);
                    }}
                  />
                </div>
                <div>
                  <span style={{ display: "block", fontSize: "12px", color: "var(--ink-faint)", marginBottom: "8px" }}>
                    Ceiling: ₹{budgetMaxInr.toLocaleString("en-IN")}
                  </span>
                  <input
                    type="range"
                    min={12000}
                    max={50000}
                    step={1000}
                    className="liquid-range"
                    value={budgetMaxInr}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setBudgetMaxInr(v);
                      if (v < budgetMinInr) setBudgetMinInr(v);
                    }}
                  />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "14px", paddingTop: "12px" }}>
                <button
                  type="button"
                  aria-pressed={petFriendly}
                  className="city-pill"
                  onClick={() => setPetFriendly((p) => !p)}
                >
                  {petFriendly ? "Pet-Friendly Required ✓" : "Pet-Friendly Optional"}
                </button>

                <button
                  type="button"
                  disabled={syncing}
                  className="btn-seal motion-anticipate"
                  onClick={() => void handleSyncRankedDeck()}
                >
                  {syncing ? "Synchronizing Deck..." : "Save Profile & View Ranked Deck ↓"}
                </button>
              </div>

              {syncNotice ? (
                <p role="status" style={{ margin: "6px 0 0", fontSize: "14px", color: "var(--earth)", fontStyle: "italic" }}>
                  {syncNotice}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        {/* Right Sticky 3D Obsidian Glance Radar + Instant Top Fit */}
        <div className="compat-live-panel depth-stage">
          <div className="depth-cast ambient" aria-hidden="true" />
          <div className="depth-cast contact" aria-hidden="true" />

          <div
            className="compat-radar-card"
            onPointerMove={handleRadarMove}
            onPointerLeave={() => setRadarTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
            style={
              {
                "--rx": `${radarTilt.rx.toFixed(2)}deg`,
                "--ry": `${radarTilt.ry.toFixed(2)}deg`,
                "--gx": `${radarTilt.gx.toFixed(1)}%`,
                "--gy": `${radarTilt.gy.toFixed(1)}%`,
              } as React.CSSProperties
            }
          >
            <span className="compat-radar-glare" aria-hidden="true" />

            <div style={{ position: "relative", zIndex: 2, display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
              <div>
                <span style={{ fontFamily: "var(--sans)", fontSize: "10px", letterSpacing: "0.22em", textTransform: "uppercase", color: "rgba(244, 238, 226, 0.62)" }}>
                  Live Harmonic Signature
                </span>
                <h2 style={{ fontFamily: "var(--display)", fontWeight: 400, fontSize: "clamp(28px, 3.6vw, 44px)", margin: "8px 0 0" }}>
                  <WordReveal text="Ranked for your exact living rhythm." accentWord="rhythm." variant="sub" />
                </h2>
              </div>

              {/* Animated SVG Radial Score Gauge */}
              <div style={{ position: "relative", width: "96px", height: "96px", flexShrink: 0 }}>
                <svg viewBox="0 0 100 100" width="96" height="96" aria-hidden="true">
                  <circle cx="50" cy="50" r={ringRadius} fill="none" stroke="rgba(244,238,226,0.14)" strokeWidth="6" />
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke="#d2614e"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 50 50)"
                    className="score-ring-arc"
                  />
                </svg>
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "grid",
                    placeItems: "center",
                    textAlign: "center",
                  }}
                >
                  <div>
                    <strong style={{ display: "block", fontFamily: "var(--display)", fontSize: "28px", lineHeight: 1, fontWeight: 400 }}>
                      {topScore}%
                    </strong>
                    <span style={{ fontFamily: "var(--sans)", fontSize: "8.5px", letterSpacing: "0.14em", textTransform: "uppercase", opacity: 0.72 }}>
                      Top Fit
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Live Morphing 5-Axis Harmonic Radar */}
            <div style={{ position: "relative", zIndex: 2, display: "grid", placeItems: "center" }}>
              <svg viewBox="0 0 240 240" width="230" height="230" aria-label="Living compatibility harmonic chart">
                {[0.33, 0.66, 1].map((ring) => (
                  <polygon
                    key={ring}
                    points={computeRadarPoints([ring, ring, ring, ring, ring])}
                    fill="none"
                    stroke="rgba(244, 238, 226, 0.14)"
                    strokeWidth="1"
                  />
                ))}
                <polygon
                  points={radarPolygon}
                  fill="rgba(157, 56, 44, 0.34)"
                  stroke="#e3826d"
                  strokeWidth="2"
                  className="radar-polygon"
                />
                <text x="120" y="24" textAnchor="middle" fill="rgba(244,238,226,0.72)" fontSize="9.5" letterSpacing="1.4">
                  QUIET
                </text>
                <text x="218" y="96" textAnchor="end" fill="rgba(244,238,226,0.72)" fontSize="9.5" letterSpacing="1.4">
                  CLEAN
                </text>
                <text x="184" y="218" textAnchor="middle" fill="rgba(244,238,226,0.72)" fontSize="9.5" letterSpacing="1.4">
                  EARLY
                </text>
                <text x="56" y="218" textAnchor="middle" fill="rgba(244,238,226,0.72)" fontSize="9.5" letterSpacing="1.4">
                  BUDGET
                </text>
                <text x="22" y="96" textAnchor="start" fill="rgba(244,238,226,0.72)" fontSize="9.5" letterSpacing="1.4">
                  WFH
                </text>
              </svg>
            </div>

            {topMatch ? (
              <div
                style={{
                  position: "relative",
                  zIndex: 2,
                  padding: "16px 18px",
                  borderRadius: "20px",
                  background: "rgba(255, 250, 240, 0.06)",
                  border: "1px solid rgba(244, 238, 226, 0.14)",
                  display: "grid",
                  gap: "8px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", fontSize: "10.5px", fontFamily: "var(--sans)", letterSpacing: "0.14em", textTransform: "uppercase", color: "#e39b78" }}>
                  <span>#1 Live Match · {topMatch.tier}</span>
                  <span>{topMatch.sanctuary.city}</span>
                </div>
                <strong style={{ fontFamily: "var(--display)", fontSize: "23px", fontWeight: 400, lineHeight: 1.15 }}>
                  <WordReveal text={topMatch.sanctuary.title} variant="sub" tone="dark" />
                </strong>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", marginTop: "4px" }}>
                  <span style={{ fontSize: "14px", color: "rgba(244, 238, 226, 0.78)" }}>
                    ₹{topMatch.sanctuary.rentInr.toLocaleString("en-IN")}/mo
                  </span>
                  <button
                    type="button"
                    className="btn-seal"
                    style={{ padding: "8px 16px" }}
                    onClick={() => {
                      setModalTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
                      setSelectedMatch(topMatch);
                    }}
                  >
                    View
                  </button>
                </div>
              </div>
            ) : (
              <div
                style={{
                  position: "relative",
                  zIndex: 2,
                  padding: "16px 18px",
                  borderRadius: "20px",
                  background: "rgba(255, 250, 240, 0.06)",
                  border: "1px solid rgba(244, 238, 226, 0.14)",
                  fontSize: "14px",
                  color: "rgba(244, 238, 226, 0.78)",
                }}
              >
                {loadingCatalog
                  ? "Updating matches..."
                  : "Save your lifestyle profile now — as soon as owners publish sanctuaries, your top match appears here."}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom: Full Ranked 3D Sanctuary Match Deck */}
      <div id="ranked-matches-deck" key={deckNonce}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: "12px" }}>
          <div>
            <p className="eyebrow">Top Matches</p>
            <h2 style={{ fontFamily: "var(--display)", fontWeight: 400, fontSize: "clamp(28px, 3.6vw, 44px)", margin: "8px 0 0" }}>
              Ranked for your exact living rhythm.
            </h2>
          </div>
          <span className="field-label">
            {loadingCatalog
              ? "Loading matches..."
              : `${displayedMatches.length} ${displayedMatches.length === 1 ? "Match" : "Matches"}`}
          </span>
        </div>

        {loadingCatalog ? (
          <div className="liquid-panel" style={{ padding: "42px 24px", textAlign: "center", marginTop: "20px" }}>
            <p style={{ margin: 0, color: "var(--ink-soft)" }}>
              Loading matches...
            </p>
          </div>
        ) : catalogError ? (
          <div className="liquid-panel" style={{ padding: "42px 24px", textAlign: "center", marginTop: "20px" }}>
            <p style={{ margin: 0, color: "var(--seal)" }}>{catalogError}</p>
          </div>
        ) : displayedMatches.length === 0 ? (
          <div className="liquid-panel" style={{ padding: "48px 24px", textAlign: "center", marginTop: "20px" }}>
            <p style={{ margin: 0, fontSize: "19px", color: "var(--ink)" }}>
              No live sanctuaries published yet to rank.
            </p>
            <p style={{ margin: "8px auto 0", maxWidth: "460px", fontSize: "15px", color: "var(--ink-soft)" }}>
              Your lifestyle preferences can still be saved above. Publish a space from List Home to
              see real-time compatibility scores.
            </p>
            <Link
              href="/host"
              className="btn-seal motion-anticipate"
              style={{ display: "inline-block", marginTop: "18px" }}
            >
              List a Sanctuary →
            </Link>
          </div>
        ) : (
          <div className="match-result-grid">
            {displayedMatches.map((entry, idx) => {
              const coverUrl = entry.sanctuary.photoUrls?.[0];
              return (
                <div key={entry.sanctuary.id} className="flip-3d-slot" style={{ animationDelay: `${idx * 65}ms` }}>
                  <article
                    className="flip-3d-card"
                    onClick={() => {
                      setModalTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
                      setSelectedMatch(entry);
                    }}
                    onPointerMove={handleCardMove}
                    onPointerLeave={handleCardLeave}
                  >
                    <span className="flip-3d-glare" aria-hidden="true" />
                    <div className="flip-3d-body" style={{ gap: "14px" }}>
                      {coverUrl ? (
                        <div
                          style={{
                            position: "relative",
                            height: "168px",
                            borderRadius: "14px",
                            overflow: "hidden",
                            border: "1px solid var(--hairline)",
                          }}
                        >
                          <Image
                            src={coverUrl}
                            alt={entry.sanctuary.title}
                            fill
                            unoptimized
                            style={{ objectFit: "cover" }}
                          />
                        </div>
                      ) : null}

                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                        <span className="flip-3d-code">
                          #{idx + 1} · {entry.sanctuary.city}
                        </span>
                        <span
                          className="motion-score-pop"
                          style={{
                            padding: "6px 14px",
                            background: entry.score >= 75 ? "var(--seal)" : "var(--ink)",
                            color: "var(--seal-ink)",
                            fontFamily: "var(--sans)",
                            fontSize: "12px",
                            fontWeight: 600,
                            letterSpacing: "0.08em",
                          }}
                        >
                          {entry.score}% Fit
                        </span>
                      </div>

                      <div>
                        <h3 style={{ fontFamily: "var(--display)", fontWeight: 400, fontSize: "26px", lineHeight: 1.12, margin: "4px 0 6px" }}>
                          <WordReveal text={entry.sanctuary.title} variant="sub" nestedInButton />
                        </h3>
                        <p style={{ margin: 0, fontSize: "13.5px", color: "var(--ink-faint)" }}>
                          {entry.sanctuary.neighbourhood} · {ROOM_TYPE_LABELS[entry.sanctuary.roomType]}
                        </p>
                      </div>

                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", fontFamily: "var(--sans)", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--earth)" }}>
                          <span>{entry.tier}</span>
                          <span>{entry.score} / 100</span>
                        </div>
                        <div className="match-bar-track">
                          <div className="match-bar-fill" style={{ width: `${entry.score}%` }} />
                        </div>
                      </div>

                      <ul style={{ margin: 0, paddingLeft: "18px", fontSize: "14px", color: "var(--ink-soft)", display: "grid", gap: "4px" }}>
                        {entry.reasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>

                      <div className="flip-3d-footer">
                        <div>
                          <strong style={{ display: "block", fontFamily: "var(--display)", fontSize: "28px", fontWeight: 400 }}>
                            ₹{entry.sanctuary.rentInr.toLocaleString("en-IN")}
                            <span style={{ fontSize: "14px", color: "var(--ink-soft)" }}> /mo</span>
                          </strong>
                          <span style={{ fontSize: "12px", color: "var(--earth)" }}>No brokerage</span>
                        </div>
                        <span className="flip-3d-cue">View →</span>
                      </div>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Double-Flip 720° 3D Match Spotlight Modal */}
      {selectedMatch ? (
        <div
          className="flip-spotlight-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="match-spotlight-title"
          onClick={() => setSelectedMatch(null)}
        >
          <div className="flip-spotlight-stage" onClick={(e) => e.stopPropagation()}>
            <div
              key={selectedMatch.sanctuary.id}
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
                <div style={{ position: "relative", zIndex: 2, display: "grid", gap: "18px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                    <span className="eyebrow">
                      {selectedMatch.score}% {selectedMatch.tier} · {selectedMatch.sanctuary.city}
                    </span>
                    <button type="button" className="btn-ghost" onClick={() => setSelectedMatch(null)}>
                      Fold Back
                    </button>
                  </div>

                  {selectedMatch.sanctuary.photoUrls?.[0] ? (
                    <div
                      style={{
                        position: "relative",
                        height: "210px",
                        borderRadius: "16px",
                        overflow: "hidden",
                        border: "1px solid var(--hairline-strong)",
                      }}
                    >
                      <Image
                        src={selectedMatch.sanctuary.photoUrls[0]}
                        alt={selectedMatch.sanctuary.title}
                        fill
                        unoptimized
                        style={{ objectFit: "cover" }}
                      />
                    </div>
                  ) : null}

                  <div>
                    <h3
                      id="match-spotlight-title"
                      style={{ fontFamily: "var(--display)", fontWeight: 400, fontSize: "clamp(30px, 4vw, 44px)", lineHeight: 1.06, margin: "0 0 10px" }}
                    >
                      <WordReveal text={selectedMatch.sanctuary.title} variant="sub" />
                    </h3>
                    <p style={{ margin: 0, fontSize: "16px", color: "var(--ink-soft)" }}>
                      {selectedMatch.sanctuary.description}
                    </p>
                  </div>

                  <div
                    style={{
                      padding: "18px 20px",
                      borderRadius: "20px",
                      background: "var(--paper)",
                      border: "1px solid var(--hairline)",
                      display: "grid",
                      gap: "8px",
                    }}
                  >
                    <span className="field-label">Why This Household Matches You</span>
                    <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "6px", fontSize: "15px" }}>
                      {selectedMatch.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "14px", paddingTop: "6px", borderTop: "1px solid var(--hairline)" }}>
                    <div>
                      <strong style={{ display: "block", fontFamily: "var(--display)", fontSize: "32px", fontWeight: 400 }}>
                        ₹{selectedMatch.sanctuary.rentInr.toLocaleString("en-IN")}/mo
                      </strong>
                      <span style={{ fontSize: "13px", color: "var(--earth)" }}>
                        Deposit ₹{selectedMatch.sanctuary.depositInr.toLocaleString("en-IN")}
                      </span>
                    </div>

                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      <Link
                        href={`/chat?listingId=${encodeURIComponent(selectedMatch.sanctuary.id)}`}
                        className="btn-seal motion-anticipate"
                        onClick={() => setSelectedMatch(null)}
                      >
                        Message Host Privately
                      </Link>
                      <Link href="/sanctuaries" className="btn-ghost" onClick={() => setSelectedMatch(null)}>
                        All Sanctuaries
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}