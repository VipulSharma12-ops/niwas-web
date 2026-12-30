"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { WordReveal } from "@/components/motion/WordReveal";
import {
  ROOM_TYPE_LABELS,
  type SanctuaryItem,
  type SanctuaryRoomType,
} from "@/lib/data/sanctuaries";
import { prefersReducedMotion } from "@/lib/motion/principles";

type ExplorerSanctuary = Omit<SanctuaryItem, "hostProfile">;

const CITIES = ["All", "Bengaluru", "Chandigarh", "Mumbai", "Pune", "Delhi NCR", "Hyderabad"] as const;

export function SanctuaryExplorer() {
  const [listings, setListings] = useState<ExplorerSanctuary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  const [city, setCity] = useState<string>("All");
  const [roomType, setRoomType] = useState<string>("ALL");
  const [maxRent, setMaxRent] = useState<number>(50000);
  const [query, setQuery] = useState<string>("");
  const [selected, setSelected] = useState<ExplorerSanctuary | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState<number>(0);
  const [modalTilt, setModalTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);

    fetch("/api/listings", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          listings?: ExplorerSanctuary[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "Unable to load live listings.");
        }
        setListings(Array.isArray(data.listings) ? data.listings : []);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setLoadError(err instanceof Error ? err.message : "Unable to load live listings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [reloadTick]);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((item) => {
      if (city !== "All" && item.city.toLowerCase() !== city.toLowerCase()) return false;
      if (roomType !== "ALL" && item.roomType !== (roomType as SanctuaryRoomType)) return false;
      if (item.rentInr > maxRent) return false;
      if (q) {
        const hay = `${item.title} ${item.city} ${item.neighbourhood} ${item.description} ${item.lifestyleTags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [listings, city, roomType, maxRent, query]);

  const openSpotlight = (item: ExplorerSanctuary) => {
    setModalTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
    setActivePhotoIdx(0);
    setSelected(item);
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

  const selectedPhotos = selected?.photoUrls ?? [];

  return (
    <div>
      {/* Curved Liquid Filter Bar */}
      <div
        className="liquid-panel"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "20px",
          padding: "26px",
          marginTop: "28px",
        }}
      >
        <div className="field-group">
          <label htmlFor="filter-search" className="field-label">
            Search Neighbourhood
          </label>
          <input
            id="filter-search"
            type="search"
            placeholder="Indiranagar, Bandra, Metro..."
            className="field-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor="filter-city" className="field-label">
            City
          </label>
          <select
            id="filter-city"
            className="field-select"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="filter-room" className="field-label">
            Space Format
          </label>
          <select
            id="filter-room"
            className="field-select"
            value={roomType}
            onChange={(e) => setRoomType(e.target.value)}
          >
            <option value="ALL">All Formats</option>
            <option value="PRIVATE_ROOM">Private Room</option>
            <option value="STUDIO">Independent Studio</option>
            <option value="ENTIRE_FLAT">Entire Flat</option>
            <option value="SHARED_ROOM">Shared Room</option>
          </select>
        </div>

        <div className="field-group">
          <label htmlFor="filter-rent" className="field-label">
            Max Rent: ₹{maxRent.toLocaleString("en-IN")}/mo
          </label>
          <input
            id="filter-rent"
            type="range"
            min={5000}
            max={100000}
            step={1000}
            value={maxRent}
            onChange={(e) => setMaxRent(Number(e.target.value))}
            style={{ accentColor: "var(--seal)", marginTop: "12px" }}
          />
        </div>
      </div>

      {/* Results Count */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          margin: "24px 0 18px",
        }}
      >
        <p className="field-label" style={{ margin: 0 }}>
          {loading
            ? "Syncing live verified sanctuaries..."
            : `Showing ${filtered.length} ${
                filtered.length === 1 ? "Sanctuary" : "Sanctuaries"
              }`}
        </p>
        <Link href="/match" className="btn-ghost motion-pill">
          Rank By My Lifestyle →
        </Link>
      </div>

      {/* States & 3D Sanctuary Cards Grid */}
      {loading ? (
        <div className="liquid-panel" style={{ padding: "42px 24px", textAlign: "center" }}>
          <p style={{ margin: 0, fontSize: "17px", color: "var(--ink-soft)" }}>
            Loading homes...
          </p>
        </div>
      ) : loadError ? (
        <div className="liquid-panel" style={{ padding: "42px 24px", textAlign: "center" }}>
          <p style={{ margin: 0, fontSize: "17px", color: "var(--ink-soft)" }}>{loadError}</p>
          <button
            type="button"
            className="btn-ghost"
            style={{ marginTop: "16px" }}
            onClick={() => setReloadTick((n) => n + 1)}
          >
            Retry
          </button>
        </div>
      ) : listings.length === 0 ? (
        <div className="liquid-panel" style={{ padding: "48px 24px", textAlign: "center" }}>
          <p style={{ margin: 0, fontSize: "19px", color: "var(--ink)" }}>
            No verified sanctuaries are published yet.
          </p>
          <p style={{ margin: "8px auto 0", maxWidth: "460px", fontSize: "15px", color: "var(--ink-soft)" }}>
            Demo listings have been cleared for live launch. Property owners can publish the first
            home now.
          </p>
          <Link
            href="/host"
            className="btn-seal motion-anticipate"
            style={{ display: "inline-block", marginTop: "18px" }}
          >
            List a Sanctuary →
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="liquid-panel" style={{ padding: "42px 24px", textAlign: "center" }}>
          <p style={{ margin: 0, fontSize: "18px", color: "var(--ink-soft)" }}>
            No sanctuaries match those exact filters yet.
          </p>
          <button
            type="button"
            className="btn-ghost"
            style={{ marginTop: "16px" }}
            onClick={() => {
              setCity("All");
              setRoomType("ALL");
              setMaxRent(100000);
              setQuery("");
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
            gap: "24px",
          }}
        >
          {filtered.map((item, idx) => {
            const coverUrl = item.photoUrls?.[0];
            const photoCount = item.photoUrls?.length ?? 0;

            return (
              <div
                key={item.id}
                className="flip-3d-slot"
                style={{ animationDelay: `${Math.min(idx, 5) * 65}ms` }}
              >
                <article
                  className="flip-3d-card"
                  onClick={() => openSpotlight(item)}
                  onPointerMove={handleCardMove}
                  onPointerLeave={handleCardLeave}
                  style={{ cursor: "pointer" }}
                >
                  <span className="flip-3d-glare" aria-hidden="true" />
                  <div
                    className="flip-3d-body"
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: "18px",
                    }}
                  >
                    <div>
                      {coverUrl ? (
                        <div
                          style={{
                            position: "relative",
                            height: "188px",
                            borderRadius: "16px",
                            overflow: "hidden",
                            marginBottom: "14px",
                            border: "1px solid var(--hairline)",
                          }}
                        >
                          <Image
                            src={coverUrl}
                            alt={item.title}
                            fill
                            unoptimized
                            style={{ objectFit: "cover" }}
                          />
                          {photoCount > 1 ? (
                            <span
                              style={{
                                position: "absolute",
                                bottom: "10px",
                                right: "10px",
                                padding: "3px 10px",
                                borderRadius: "999px",
                                background: "rgba(25, 21, 18, 0.72)",
                                color: "#ffffff",
                                fontSize: "11.5px",
                              }}
                            >
                              {photoCount} Photos
                            </span>
                          ) : null}
                        </div>
                      ) : null}

                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: "10px",
                          alignItems: "baseline",
                        }}
                      >
                        <span className="flip-3d-code">{item.city}</span>
                        <span className="flip-3d-tag">{ROOM_TYPE_LABELS[item.roomType]}</span>
                      </div>

                      <h2
                        style={{
                          fontFamily: "var(--display)",
                          fontWeight: 400,
                          fontSize: "27px",
                          lineHeight: 1.12,
                          margin: "12px 0 6px",
                        }}
                      >
                        <WordReveal text={item.title} variant="sub" nestedInButton />
                      </h2>
                      <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-faint)" }}>
                        {item.neighbourhood} · Available {item.availableFrom}
                      </p>

                      <p style={{ margin: "14px 0 0", fontSize: "15.5px", color: "var(--ink-soft)" }}>
                        {item.description}
                      </p>
                    </div>

                    <div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "16px" }}>
                        {item.lifestyleTags.map((tag) => (
                          <span key={tag} className="liquid-tag">
                            {tag}
                          </span>
                        ))}
                      </div>

                      <div
                        style={{
                          paddingTop: "14px",
                          borderTop: "1px solid var(--hairline)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "12px",
                        }}
                      >
                        <div>
                          <strong
                            style={{
                              display: "block",
                              fontFamily: "var(--display)",
                              fontSize: "28px",
                              fontWeight: 400,
                            }}
                          >
                            ₹{item.rentInr.toLocaleString("en-IN")}
                            <span style={{ fontSize: "15px", color: "var(--ink-soft)" }}> /mo</span>
                          </strong>
                          <span style={{ fontSize: "12px", color: "var(--earth)" }}>
                            Deposit ₹{item.depositInr.toLocaleString("en-IN")}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn-seal motion-anticipate"
                          onClick={(e) => {
                            e.stopPropagation();
                            openSpotlight(item);
                          }}
                        >
                          View
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}

      {/* Double-Flip 3D Sanctuary Spotlight */}
      {selected ? (
        <div
          className="flip-spotlight-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sanctuary-inspect-title"
          onClick={() => setSelected(null)}
        >
          <div className="flip-spotlight-stage" onClick={(e) => e.stopPropagation()}>
            <div
              key={selected.id}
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
                <div style={{ position: "relative", zIndex: 2 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                    <p className="eyebrow">
                      {selected.city} · {selected.neighbourhood}
                    </p>
                    <button type="button" className="btn-ghost" onClick={() => setSelected(null)}>
                      Fold Back
                    </button>
                  </div>

                  {selectedPhotos.length > 0 ? (
                    <div style={{ display: "grid", gap: "10px", marginTop: "14px" }}>
                      <div
                        style={{
                          position: "relative",
                          height: "240px",
                          borderRadius: "16px",
                          overflow: "hidden",
                          border: "1px solid var(--hairline-strong)",
                        }}
                      >
                        <Image
                          src={selectedPhotos[activePhotoIdx] ?? selectedPhotos[0] ?? ""}
                          alt={`${selected.title} photo ${activePhotoIdx + 1}`}
                          fill
                          unoptimized
                          style={{ objectFit: "cover" }}
                        />
                      </div>

                      {selectedPhotos.length > 1 ? (
                        <div style={{ display: "flex", gap: "8px", overflowX: "auto", paddingBottom: "4px" }}>
                          {selectedPhotos.map((url, idx) => (
                            <button
                              key={url}
                              type="button"
                              onClick={() => setActivePhotoIdx(idx)}
                              aria-label={`View photo ${idx + 1}`}
                              style={{
                                position: "relative",
                                width: "68px",
                                height: "50px",
                                flexShrink: 0,
                                borderRadius: "8px",
                                overflow: "hidden",
                                padding: 0,
                                cursor: "pointer",
                                border:
                                  idx === activePhotoIdx
                                    ? "2px solid var(--seal)"
                                    : "1px solid var(--hairline-strong)",
                              }}
                            >
                              <Image
                                src={url}
                                alt={`Thumbnail ${idx + 1}`}
                                fill
                                unoptimized
                                style={{ objectFit: "cover" }}
                              />
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <h3
                    id="sanctuary-inspect-title"
                    style={{
                      fontFamily: "var(--display)",
                      fontWeight: 400,
                      fontSize: "clamp(30px, 4vw, 42px)",
                      margin: "14px 0 10px",
                      lineHeight: 1.06,
                    }}
                  >
                    <WordReveal text={selected.title} variant="sub" />
                  </h3>
                  <p style={{ margin: 0, fontSize: "16.5px", color: "var(--ink-soft)" }}>
                    {selected.description}
                  </p>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                      gap: "14px",
                      margin: "22px 0",
                      padding: "18px",
                      borderRadius: "20px",
                      background: "var(--paper)",
                      border: "1px solid var(--hairline)",
                    }}
                  >
                    <div>
                      <span className="field-label">Monthly Rent</span>
                      <strong style={{ display: "block", fontSize: "21px", fontWeight: 500 }}>
                        ₹{selected.rentInr.toLocaleString("en-IN")}
                      </strong>
                    </div>
                    <div>
                      <span className="field-label">Security Deposit</span>
                      <strong style={{ display: "block", fontSize: "21px", fontWeight: 500 }}>
                        ₹{selected.depositInr.toLocaleString("en-IN")}
                      </strong>
                    </div>
                    <div>
                      <span className="field-label">Brokerage</span>
                      <strong
                        style={{
                          display: "block",
                          fontSize: "21px",
                          fontWeight: 500,
                          color: "var(--seal)",
                        }}
                      >
                        ₹0
                      </strong>
                    </div>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "22px" }}>
                    {selected.trustBadges.map((badge) => (
                      <span key={badge} className="liquid-tag">
                        {badge}
                      </span>
                    ))}
                  </div>

                  <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                    <Link
                      href={`/chat?listingId=${encodeURIComponent(selected.id)}`}
                    >
                      Message Host Privately
                    </Link>
                    <Link href="/match" className="btn-ghost" onClick={() => setSelected(null)}>
                      Check My Fit Score
                    </Link>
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