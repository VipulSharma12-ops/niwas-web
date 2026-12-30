"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { NivasLoader } from "@/components/motion/NivasLoader";
import { WordReveal } from "@/components/motion/WordReveal";
import { ROOM_TYPE_LABELS, type SanctuaryRoomType } from "@/lib/data/sanctuaries";
import { prefersReducedMotion } from "@/lib/motion/principles";

const CITIES = ["Bengaluru", "Chandigarh", "Mumbai", "Pune", "Delhi NCR", "Hyderabad"] as const;

const SUGGESTED_TAGS = [
  "Early Riser",
  "Non-Smoking",
  "Vegetarian Friendly",
  "Pet Friendly",
  "WFH Ready",
  "Metro Walkable",
  "Inverter Backup",
  "Direct Owner",
] as const;

type ListingStatus = "DRAFT" | "PENDING_VERIFICATION" | "PUBLISHED" | "PAUSED" | "ARCHIVED";

interface OwnerListing {
  id: string;
  slug: string;
  title: string;
  description: string;
  city: string;
  neighbourhood: string;
  roomType: SanctuaryRoomType;
  rentInr: number;
  depositInr: number;
  brokerageInr: number;
  availableFrom: string;
  lifestyleTags: string[];
  photoUrls: string[];
  status: ListingStatus;
}

const STATUS_LABELS: Record<ListingStatus, string> = {
  PUBLISHED: "Live on Directory",
  PAUSED: "Paused",
  PENDING_VERIFICATION: "Pending Email Verification",
  DRAFT: "Draft",
  ARCHIVED: "Archived",
};

function getDefaultMoveInDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 7);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function OwnerListingConsole() {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [city, setCity] = useState<string>("Bengaluru");
  const [neighbourhood, setNeighbourhood] = useState("");
  const [roomType, setRoomType] = useState<SanctuaryRoomType>("PRIVATE_ROOM");
  const [rentInr, setRentInr] = useState<number>(22000);
  const [depositInr, setDepositInr] = useState<number>(44000);
  const [availableFrom, setAvailableFrom] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState<string[]>(["Direct Owner", "Non-Smoking"]);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [previewTilt, setPreviewTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const [authState, setAuthState] = useState<"loading" | "ready" | "unauthenticated" | "not_owner">(
    "loading"
  );
  const [verificationTier, setVerificationTier] = useState<string | null>(null);
  const [myListings, setMyListings] = useState<OwnerListing[]>([]);
  const [busyListingId, setBusyListingId] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const loadMyListings = useCallback(async () => {
    try {
      const response = await fetch("/api/listings?mine=1", { cache: "no-store" });
      if (response.status === 401) {
        setLoadFailed(false);
        setError(null);
        setAuthState("unauthenticated");
        setMyListings([]);
        return;
      }
      if (response.status === 403) {
        setLoadFailed(false);
        setError(null);
        setAuthState("not_owner");
        setMyListings([]);
        return;
      }
      const data = (await response.json().catch(() => ({}))) as {
        listings?: OwnerListing[];
        verificationTier?: string;
        error?: string;
      };
      if (response.ok) {
        setLoadFailed(false);
        setAuthState("ready");
        setVerificationTier(data.verificationTier ?? null);
        setMyListings(Array.isArray(data.listings) ? data.listings : []);
      } else {
        setLoadFailed(true);
        setError(data.error || "Unable to load your listings right now. Please retry.");
        setAuthState("ready");
      }
    } catch {
      setLoadFailed(true);
      setError("Network issue while loading your listings. Please retry.");
      setAuthState("ready");
    }
  }, []);

  useEffect(() => {
    void loadMyListings();
    setAvailableFrom((prev) => prev || getDefaultMoveInDate());
  }, [loadMyListings]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setCity("Bengaluru");
    setNeighbourhood("");
    setRoomType("PRIVATE_ROOM");
    setRentInr(22000);
    setDepositInr(44000);
    setAvailableFrom(getDefaultMoveInDate());
    setDescription("");
    setTags(["Direct Owner", "Non-Smoking"]);
    setPhotoUrls([]);
    setUploadError(null);
    setError(null);
  };

  const toggleTag = (tag: string) => {
    setTags((prev) =>
      prev.includes(tag)
        ? prev.filter((item) => item !== tag)
        : prev.length < 6
          ? [...prev, tag]
          : prev
    );
  };

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    const remainingSlots = 6 - photoUrls.length;
    if (remainingSlots <= 0) {
      setUploadError("You can attach up to 6 photos per listing.");
      return;
    }

    const batch = files.slice(0, remainingSlots);
    setUploadError(null);
    setUploadingPhoto(true);

    try {
      const uploadedUrls: string[] = [];
      for (const file of batch) {
        if (file.size > 4 * 1024 * 1024) {
          setUploadError(`${file.name} exceeds 4 MB. Compress or pick a smaller photo.`);
          continue;
        }
        const formData = new FormData();
        formData.append("file", file);

        const response = await fetch("/api/listings/upload", {
          method: "POST",
          body: formData,
        });

        const data = (await response.json().catch(() => ({}))) as {
          ok?: boolean;
          url?: string;
          error?: string;
        };

        if (!response.ok || !data.url) {
          setUploadError(data.error || `Could not upload ${file.name}.`);
          break;
        }

        uploadedUrls.push(data.url);
      }

      if (uploadedUrls.length > 0) {
        setPhotoUrls((prev) => [...prev, ...uploadedUrls].slice(0, 6));
      }
    } catch {
      setUploadError("Network error while uploading photos.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const removePhoto = (urlToRemove: string) => {
    setPhotoUrls((prev) => prev.filter((url) => url !== urlToRemove));
    void fetch("/api/listings/upload", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: urlToRemove }),
    }).catch(() => undefined);
  };

  const handlePreviewMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || prefersReducedMotion()) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    setPreviewTilt({
      rx: (0.5 - py) * 9,
      ry: (px - 0.5) * 10,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const handleResendVerification = async () => {
    setResendingVerify(true);
    setVerifyNotice(null);
    try {
      const response = await fetch("/api/auth/resend-verification", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        error?: string;
      };
      setVerifyNotice(
        response.ok
          ? data.message || "Verification link sent. Check your inbox."
          : data.error || "Unable to send verification link right now."
      );
    } catch {
      setVerifyNotice("Network error while sending verification link.");
    } finally {
      setResendingVerify(false);
    }
  };

  const startEditing = (listing: OwnerListing) => {
    setEditingId(listing.id);
    setTitle(listing.title);
    setCity(listing.city);
    setNeighbourhood(listing.neighbourhood);
    setRoomType(listing.roomType);
    setRentInr(listing.rentInr);
    setDepositInr(listing.depositInr);
    setAvailableFrom(listing.availableFrom);
    setDescription(listing.description);
    setTags(listing.lifestyleTags);
    setPhotoUrls(listing.photoUrls ?? []);
    setUploadError(null);
    setConfirmDeleteId(null);
    setError(null);
    setStatusMessage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleStatus = async (listing: OwnerListing) => {
    const nextStatus = listing.status === "PUBLISHED" ? "PAUSED" : "PUBLISHED";
    setBusyListingId(listing.id);
    setBusyLabel(nextStatus === "PAUSED" ? "Pausing Listing..." : "Publishing Listing...");
    setError(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/listings/${listing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        listing?: OwnerListing;
      };
      if (!response.ok || !data.listing) {
        setError(data.error || "Unable to update listing visibility.");
        return;
      }
      setMyListings((prev) =>
        prev.map((item) => (item.id === listing.id ? data.listing! : item))
      );
      setStatusMessage(
        nextStatus === "PUBLISHED"
          ? `"${listing.title}" is now live on Nivas Sanctuaries.`
          : `"${listing.title}" has been paused from public search.`
      );
    } catch {
      setError("Network error while updating listing status.");
    } finally {
      setBusyListingId(null);
      setBusyLabel(null);
    }
  };

  const handleDeleteListing = async (listing: OwnerListing) => {
    setBusyListingId(listing.id);
    setBusyLabel("Deleting Listing...");
    setError(null);
    setStatusMessage(null);
    try {
      const response = await fetch(`/api/listings/${listing.id}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!response.ok) {
        setError(data.error || "Unable to delete listing right now.");
        return;
      }
      setMyListings((prev) => prev.filter((item) => item.id !== listing.id));
      if (editingId === listing.id) {
        resetForm();
      }
      setConfirmDeleteId(null);
      setStatusMessage(`"${listing.title}" has been removed.`);
    } catch {
      setError("Network error while deleting listing.");
    } finally {
      setBusyListingId(null);
      setBusyLabel(null);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setStatusMessage(null);

    if (authState === "unauthenticated") {
      setError("Please log in with a Verified Property Owner account to publish listings.");
      return;
    }
    if (authState === "not_owner") {
      setError("Your current account is set as Seeker. Sign in with an Owner account to list homes.");
      return;
    }
    if (title.trim().length < 8) {
      setError("Add a descriptive home title (at least 8 characters).");
      return;
    }
    if (neighbourhood.trim().length < 2) {
      setError("Enter the neighbourhood or sector.");
      return;
    }
    if (description.trim().length < 30) {
      setError("Share at least 30 characters describing light, house norms, and lease terms.");
      return;
    }

    setSubmitting(true);
    try {
      const isEditing = Boolean(editingId);
      const endpoint = isEditing ? `/api/listings/${editingId}` : "/api/listings";
      const method = isEditing ? "PATCH" : "POST";

      const payload = isEditing
        ? {
            title: title.trim(),
            description: description.trim(),
            city,
            neighbourhood: neighbourhood.trim(),
            roomType,
            rentInr,
            depositInr,
            availableFrom,
            lifestyleTags: tags,
            photoUrls,
          }
        : {
            title: title.trim(),
            description: description.trim(),
            city,
            neighbourhood: neighbourhood.trim(),
            roomType,
            rentInr,
            depositInr,
            brokerageInr: 0,
            availableFrom,
            lifestyleTags: tags,
            photoUrls,
          };

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        issues?: Array<{ message: string }>;
        listing?: OwnerListing;
      };

      if (!response.ok || !data.ok) {
        setError(data.issues?.[0]?.message || data.error || "Unable to save listing.");
        return;
      }

      if (isEditing && data.listing) {
        setMyListings((prev) =>
          prev.map((item) => (item.id === editingId ? data.listing! : item))
        );
        resetForm();
        setStatusMessage("Changes saved to your listing.");
      } else {
        resetForm();
        setStatusMessage(data.message || "Your listing has been saved.");
        await loadMyListings();
      }
    } catch {
      setError("Network error while saving your listing. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const activeLoaderLabel = uploadingPhoto
    ? "Uploading Photos..."
    : submitting
      ? editingId
        ? "Saving Changes..."
        : "Publishing Listing..."
      : busyListingId
        ? busyLabel || "Updating..."
        : null;

  return (
    <div style={{ display: "grid", gap: "36px", marginTop: "28px" }}>
      <NivasLoader
        visible={Boolean(activeLoaderLabel)}
        label={activeLoaderLabel ?? undefined}
      />

    {loadFailed ? (
        <div
          className="liquid-panel"
          role="alert"
          style={{
            padding: "14px 18px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
            borderColor: "var(--seal)",
          }}
        >
          <span style={{ fontSize: "13.5px", color: "var(--seal)" }}>
            {error || "Could not load your listings."}
          </span>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              setError(null);
              setLoadFailed(false);
              setAuthState("loading");
              void loadMyListings();
            }}
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* Owner Auth / Verification Status Strip */}
      {authState === "unauthenticated" ? (
        <div
          className="liquid-panel"
          style={{
            padding: "20px 24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <strong style={{ display: "block", fontSize: "16px" }}>
              Owner Sign-In Required to Publish
            </strong>
            <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--ink-soft)" }}>
              Log in or create a Verified Property Owner account to upload photos and manage live
              0% brokerage listings.
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <Link href="/auth?mode=login" className="btn-ghost">
              Log In
            </Link>
            <Link href="/auth?mode=register" className="btn-seal">
              Sign Up as Owner
            </Link>
          </div>
        </div>
      ) : authState === "not_owner" ? (
        <div className="liquid-panel" style={{ padding: "20px 24px" }}>
          <strong style={{ display: "block", fontSize: "16px", color: "var(--seal)" }}>
            Seeker Account Active
          </strong>
          <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--ink-soft)" }}>
            Listings can only be published from a Property Owner account. Sign out from Vault and
            register or log in with an Owner account to list spaces.
          </p>
        </div>
      ) : authState === "ready" && verificationTier === "UNVERIFIED" ? (
        <div
          className="liquid-panel"
          style={{
            padding: "18px 24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <strong style={{ display: "block", fontSize: "15.5px" }}>
              Verify Your Email to Publish Instantly
            </strong>
            <p style={{ margin: "4px 0 0", fontSize: "13.5px", color: "var(--ink-soft)" }}>
              You can draft listings now, and they will go live as soon as your email is verified.
              {verifyNotice ? ` ${verifyNotice}` : ""}
            </p>
          </div>
          <button
            type="button"
            disabled={resendingVerify}
            onClick={handleResendVerification}
            className="btn-ghost"
          >
            {resendingVerify ? "Sending..." : "Resend Verification Email"}
          </button>
        </div>
      ) : null}

      {/* Main Split: Form + Live 3D Preview */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "28px",
          alignItems: "start",
        }}
      >
        {/* Left: Sculpted Listing Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="liquid-panel"
          style={{ padding: "clamp(24px, 4vw, 36px)", display: "grid", gap: "20px" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <span className="eyebrow">
              {editingId ? "Editing Saved Sanctuary" : "Direct Owner Submission"}
            </span>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <span
                className="liquid-tag"
                style={{ color: "var(--seal)", borderColor: "rgba(157, 56, 44, 0.32)" }}
              >
                No Brokerage
              </span>
              {editingId ? (
                <button
                  type="button"
                  onClick={resetForm}
                  className="btn-ghost"
                  style={{ padding: "6px 12px", fontSize: "12px" }}
                >
                  Cancel Edit
                </button>
              ) : null}
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="host-title" className="field-label">
              Sanctuary Headline
            </label>
            <input
              id="host-title"
              type="text"
              placeholder="e.g. Sunlit 2BHK Courtyard Room near Metro"
              className="field-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
            <div className="field-group">
              <label htmlFor="host-city" className="field-label">
                City
              </label>
              <select
                id="host-city"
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
              <label htmlFor="host-room" className="field-label">
                Space Format
              </label>
              <select
                id="host-room"
                className="field-select"
                value={roomType}
                onChange={(e) => setRoomType(e.target.value as SanctuaryRoomType)}
              >
                <option value="PRIVATE_ROOM">Private Room</option>
                <option value="STUDIO">Independent Studio</option>
                <option value="ENTIRE_FLAT">Entire Flat</option>
                <option value="SHARED_ROOM">Shared Room</option>
              </select>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
            <div className="field-group">
              <label htmlFor="host-area" className="field-label">
                Neighbourhood / Sector
              </label>
              <input
                id="host-area"
                type="text"
                placeholder="Indiranagar, Sector 17..."
                className="field-input"
                value={neighbourhood}
                onChange={(e) => setNeighbourhood(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="host-date" className="field-label">
                Available From
              </label>
              <input
                id="host-date"
                type="date"
                className="field-input"
                value={availableFrom}
                onChange={(e) => setAvailableFrom(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "14px" }}>
            <div className="field-group">
              <label htmlFor="host-rent" className="field-label">
                Monthly Rent (₹)
              </label>
              <input
                id="host-rent"
                type="number"
                min={3000}
                max={500000}
                step={500}
                className="field-input"
                value={rentInr}
                onChange={(e) => setRentInr(Number(e.target.value))}
              />
            </div>

            <div className="field-group">
              <label htmlFor="host-deposit" className="field-label">
                Deposit (₹)
              </label>
              <input
                id="host-deposit"
                type="number"
                min={0}
                max={2000000}
                step={1000}
                className="field-input"
                value={depositInr}
                onChange={(e) => setDepositInr(Number(e.target.value))}
              />
            </div>

            <div className="field-group">
              <label htmlFor="host-brokerage" className="field-label">
                Brokerage
              </label>
              <input
                id="host-brokerage"
                type="text"
                readOnly
                value="₹0"
                className="field-input"
                style={{ color: "var(--seal)", fontWeight: 500 }}
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="host-desc" className="field-label">
              Home Story &amp; House Expectations
            </label>
            <textarea
              id="host-desc"
              rows={4}
              placeholder="Describe natural light, quiet hours, internet, utility split, and what makes this a calm home..."
              className="field-textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {/* Cloud Property Photos Upload */}
          <div
            style={{
              padding: "16px 18px",
              borderRadius: "20px",
              background: "var(--paper)",
              border: "1px solid var(--hairline-strong)",
              display: "grid",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
              <label htmlFor="host-photos" className="field-label" style={{ cursor: "pointer" }}>
                Property Photos ({photoUrls.length}/6)
              </label>
              <span style={{ fontSize: "12px", color: "var(--ink-faint)" }}>
                JPG, PNG, WebP · Max 4 MB each
              </span>
            </div>

            <input
              id="host-photos"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={uploadingPhoto || photoUrls.length >= 6 || authState !== "ready"}
              onChange={(e) => void handlePhotoUpload(e)}
              style={{ fontSize: "13px" }}
            />

            {authState !== "ready" && authState !== "loading" ? (
              <p style={{ margin: 0, fontSize: "12.5px", color: "var(--ink-faint)" }}>
                Sign in with a Property Owner account to upload photos.
              </p>
            ) : null}

            {uploadError ? (
              <p role="alert" style={{ margin: 0, fontSize: "13px", color: "var(--seal)" }}>
                {uploadError}
              </p>
            ) : null}

            {photoUrls.length > 0 ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))",
                  gap: "10px",
                }}
              >
                {photoUrls.map((url, idx) => (
                  <div
                    key={url}
                    style={{
                      position: "relative",
                      height: "78px",
                      borderRadius: "10px",
                      overflow: "hidden",
                      border: "1px solid var(--hairline-strong)",
                    }}
                  >
                    <Image
                      src={url}
                      alt={`Uploaded room photo ${idx + 1}`}
                      fill
                      unoptimized
                      style={{ objectFit: "cover" }}
                    />
                    <button
                      type="button"
                      aria-label={`Remove photo ${idx + 1}`}
                      onClick={() => removePhoto(url)}
                      style={{
                        position: "absolute",
                        top: "4px",
                        right: "4px",
                        width: "22px",
                        height: "22px",
                        borderRadius: "999px",
                        border: "none",
                        background: "rgba(25, 21, 18, 0.78)",
                        color: "#ffffff",
                        fontSize: "12px",
                        cursor: "pointer",
                        lineHeight: 1,
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="field-group">
            <span className="field-label">Lifestyle Tags (Pick up to 6)</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "6px" }}>
              {SUGGESTED_TAGS.map((tag) => {
                const active = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className="liquid-chip"
                    style={
                      active
                        ? {
                            background: "var(--ink)",
                            color: "var(--paper-elevated)",
                            borderColor: "var(--ink)",
                          }
                        : undefined
                    }
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {error && !loadFailed ? (
            <p role="alert" style={{ margin: 0, color: "var(--seal)", fontSize: "15px" }}>
              {error}
            </p>
          ) : null}

          {statusMessage ? (
            <div
              role="status"
              style={{
                padding: "16px 18px",
                borderRadius: "18px",
                background: "rgba(62, 138, 89, 0.1)",
                border: "1px solid rgba(62, 138, 89, 0.35)",
                fontSize: "15px",
                color: "var(--ink)",
              }}
            >
              <strong>{statusMessage}</strong>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting || uploadingPhoto}
            className="btn-seal motion-anticipate"
          >
            {submitting
              ? editingId
                ? "Saving Changes..."
                : "Publishing Listing..."
              : editingId
                ? "Save Listing Changes"
                : "Publish Listing"}
          </button>
        </form>

        {/* Right: Live 3D Interactive Listing Preview */}
        <div style={{ position: "sticky", top: "calc(var(--nav-h) + 24px)", perspective: "1400px" }}>
          <p className="eyebrow" style={{ marginBottom: "14px" }}>
            Live Preview
          </p>

          <div
            className="flip-3d-card"
            onPointerMove={handlePreviewMove}
            onPointerLeave={() => setPreviewTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
            style={
              {
                transform: `rotateX(${previewTilt.rx.toFixed(2)}deg) rotateY(${previewTilt.ry.toFixed(2)}deg)`,
                "--gx": `${previewTilt.gx.toFixed(1)}%`,
                "--gy": `${previewTilt.gy.toFixed(1)}%`,
                cursor: "default",
              } as React.CSSProperties
            }
          >
            <span className="flip-3d-glare" aria-hidden="true" />
            <div className="flip-3d-body" style={{ gap: "14px" }}>
              {photoUrls[0] ? (
                <div
                  style={{
                    position: "relative",
                    height: "190px",
                    borderRadius: "16px",
                    overflow: "hidden",
                    border: "1px solid var(--hairline)",
                  }}
                >
                  <Image
                    src={photoUrls[0]}
                    alt={title.trim() || "Listing cover preview"}
                    fill
                    unoptimized
                    style={{ objectFit: "cover" }}
                  />
                  {photoUrls.length > 1 ? (
                    <span
                      style={{
                        position: "absolute",
                        bottom: "10px",
                        right: "10px",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        background: "rgba(25, 21, 18, 0.72)",
                        color: "#ffffff",
                        fontSize: "12px",
                      }}
                    >
                      {photoUrls.length} Photos
                    </span>
                  ) : null}
                </div>
              ) : null}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                <span className="flip-3d-code">{city}</span>
                <span className="flip-3d-tag">{ROOM_TYPE_LABELS[roomType]}</span>
              </div>

              <h3
                style={{
                  fontFamily: "var(--display)",
                  fontWeight: 400,
                  fontSize: "32px",
                  lineHeight: 1.08,
                  margin: "6px 0 0",
                }}
              >
                <WordReveal
                  text={title.trim() || "Your Sunlit Sanctuary Title Appears Here"}
                  variant="sub"
                />
              </h3>

              <p style={{ margin: 0, fontSize: "14px", color: "var(--ink-faint)" }}>
                {neighbourhood.trim() || "Neighbourhood / Sector"} · Available {availableFrom || "Soon"}
              </p>

              <p style={{ margin: "6px 0 0", fontSize: "15.5px", color: "var(--ink-soft)", lineHeight: 1.58 }}>
                {description.trim() || "Start typing on the left to preview your listing."}
              </p>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "6px" }}>
                {tags.map((tag) => (
                  <span key={tag} className="liquid-tag">
                    {tag}
                  </span>
                ))}
              </div>

              <div className="flip-3d-footer" style={{ marginTop: "14px" }}>
                <div>
                  <strong style={{ display: "block", fontFamily: "var(--display)", fontSize: "34px", fontWeight: 400 }}>
                    ₹{Number.isFinite(rentInr) ? rentInr.toLocaleString("en-IN") : "0"}
                    <span style={{ fontSize: "15px", color: "var(--ink-soft)" }}> /mo</span>
                  </strong>
                  <span style={{ fontSize: "12.5px", color: "var(--earth)" }}>
                    Deposit ₹{Number.isFinite(depositInr) ? depositInr.toLocaleString("en-IN") : "0"}
                  </span>
                </div>
                <Link href="/sanctuaries" className="btn-ghost" style={{ padding: "8px 16px" }}>
                  Directory
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Owner's Saved & Live Listings CRUD Manager */}
      {authState === "ready" ? (
        <section className="liquid-panel" style={{ padding: "clamp(22px, 3.5vw, 34px)" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              marginBottom: "20px",
            }}
          >
            <div>
              <p className="eyebrow" style={{ margin: 0 }}>
                Your Listings
              </p>
              <h2
                style={{
                  fontFamily: "var(--display)",
                  fontWeight: 400,
                  fontSize: "clamp(24px, 3vw, 32px)",
                  margin: "6px 0 0",
                }}
              >
                My Sanctuaries ({myListings.length})
              </h2>
            </div>
            <Link href="/sanctuaries" className="btn-ghost">
              View Live Directory →
            </Link>
          </div>

          {myListings.length === 0 ? (
            <p style={{ margin: 0, color: "var(--ink-soft)", fontSize: "15px" }}>
              You have not published any sanctuaries yet. Fill the form above to list your first
              zero-brokerage space.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "14px" }}>
              {myListings.map((item) => {
                const isBusy = busyListingId === item.id;
                const isPublished = item.status === "PUBLISHED";
                return (
                  <div
                    key={item.id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: item.photoUrls?.[0] ? "96px 1fr auto" : "1fr auto",
                      gap: "16px",
                      alignItems: "center",
                      padding: "16px",
                      borderRadius: "18px",
                      background: "var(--paper)",
                      border: "1px solid var(--hairline-strong)",
                    }}
                  >
                    {item.photoUrls?.[0] ? (
                      <div
                        style={{
                          position: "relative",
                          width: "96px",
                          height: "74px",
                          borderRadius: "12px",
                          overflow: "hidden",
                        }}
                      >
                        <Image
                          src={item.photoUrls[0]}
                          alt={item.title}
                          fill
                          unoptimized
                          style={{ objectFit: "cover" }}
                        />
                      </div>
                    ) : null}

                    <div>
                      <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                        <strong style={{ fontSize: "17px", fontWeight: 500 }}>{item.title}</strong>
                        <span
                          className="liquid-tag"
                          style={
                            isPublished
                              ? { color: "var(--earth)", borderColor: "var(--earth)" }
                              : { color: "var(--ink-soft)" }
                          }
                        >
                          {STATUS_LABELS[item.status]}
                        </span>
                      </div>
                      <p style={{ margin: "4px 0 0", fontSize: "13.5px", color: "var(--ink-soft)" }}>
                        {item.city} · {item.neighbourhood} · {ROOM_TYPE_LABELS[item.roomType]} · ₹
                        {item.rentInr.toLocaleString("en-IN")}/mo · {item.photoUrls?.length ?? 0}{" "}
                        photos
                      </p>
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEditing(item)}
                        className="btn-ghost"
                        style={{ padding: "8px 14px", fontSize: "12.5px" }}
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleStatus(item)}
                        className="btn-ghost"
                        style={{ padding: "8px 14px", fontSize: "12.5px" }}
                      >
                        {isBusy ? "Saving..." : isPublished ? "Pause" : "Publish"}
                      </button>

                      {confirmDeleteId === item.id ? (
                        <div style={{ display: "inline-flex", gap: "6px" }}>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteListing(item)}
                            className="btn-seal"
                            style={{ padding: "8px 14px", fontSize: "12.5px" }}
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="btn-ghost"
                            style={{ padding: "8px 12px", fontSize: "12.5px" }}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="btn-ghost"
                          style={{
                            padding: "8px 14px",
                            fontSize: "12.5px",
                            color: "var(--seal)",
                            borderColor: "rgba(157, 56, 44, 0.35)",
                          }}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}