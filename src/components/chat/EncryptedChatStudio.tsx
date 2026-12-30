"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  decryptMessage,
  deriveSharedAesKey,
  encryptMessage,
  generateE2eeIdentity,
  importPeerPublicKey,
  type EncryptedPayload,
  type LocalIdentity,
} from "@/lib/crypto/e2ee";

interface ThreadParticipant {
  id: string;
  fullName: string;
  role: string;
  e2eePublicKey: string | null;
}

interface ThreadListing {
  id: string;
  title: string;
  city: string;
  neighbourhood: string;
  rentInr: number;
}

interface ThreadItem {
  id: string;
  listingId: string | null;
  updatedAt: string;
  listing: ThreadListing | null;
  participantA: ThreadParticipant;
  participantB: ThreadParticipant;
}

interface WireMessageRecord {
  id: string;
  senderId: string;
  ciphertext: string;
  iv: string;
  authTag: string;
  senderKeyFingerprint: string;
  createdAt: string;
}

interface DecryptedChatMessage {
  id: string;
  senderId: string;
  isYou: boolean;
  timestamp: string;
  text: string;
  wire: EncryptedPayload;
  integrityStatus: "verified" | "undecryptable";
}

const QUICK_REPLIES = [
  "Is Saturday 11 AM good for a flat visit?",
  "Could you share the monthly electricity & Wi-Fi split?",
  "Is the rental agreement direct with the owner?",
] as const;

// Persist non-extractable ECDH CryptoKeyPair in browser IndexedDB per user
const IDB_NAME = "nivas_e2ee_keystore_v1";
const IDB_STORE = "identities";

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadOrCreateDeviceIdentity(userId: string): Promise<LocalIdentity> {
  try {
    const db = await openKeyDb();
    const existing = await new Promise<LocalIdentity | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(userId);
      req.onsuccess = () => resolve(req.result as LocalIdentity | undefined);
      req.onerror = () => reject(req.error);
    });

    if (existing?.keyPair?.privateKey && existing.publicKeyB64 && existing.fingerprint) {
      return existing;
    }

    const fresh = await generateE2eeIdentity();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(fresh, userId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return fresh;
  } catch {
    return generateE2eeIdentity();
  }
}

function EncryptedChatStudioInner() {
  const searchParams = useSearchParams();
  const listingIdParam = searchParams.get("listingId");

  const [authState, setAuthState] = useState<"loading" | "ready" | "unauthenticated">("loading");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [myIdentity, setMyIdentity] = useState<LocalIdentity | null>(null);
  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  const [sharedKey, setSharedKey] = useState<CryptoKey | null>(null);
  const [peerKeyFingerprint, setPeerKeyFingerprint] = useState<string | null>(null);
  const [messages, setMessages] = useState<DecryptedChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [keyMismatchPending, setKeyMismatchPending] = useState(false);
  const [activatingKey, setActivatingKey] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [tamperCheckResult, setTamperCheckResult] = useState<string | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const listingHandledRef = useRef<string | null>(null);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? null,
    [threads, activeThreadId]
  );

  const activePeer = useMemo(() => {
    if (!activeThread || !currentUserId) return null;
    return activeThread.participantA.id === currentUserId
      ? activeThread.participantB
      : activeThread.participantA;
  }, [activeThread, currentUserId]);

  const loadThreads = useCallback(async () => {
    const res = await fetch("/api/chat/threads", { cache: "no-store" });
    if (res.status === 401) {
      setAuthState("unauthenticated");
      return null;
    }
    const data = (await res.json().catch(() => ({}))) as {
      currentUserId?: string;
      threads?: ThreadItem[];
      error?: string;
    };
    if (!res.ok || !data.currentUserId) {
      throw new Error(data.error || "Unable to load encrypted threads.");
    }
    setCurrentUserId(data.currentUserId);
    const list = Array.isArray(data.threads) ? data.threads : [];
    setThreads(list);
    setAuthState("ready");
    return { userId: data.currentUserId, list };
  }, []);

  // 1. Initialize auth, device E2EE keypair, register public key, and handle ?listingId=
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        if (!window.crypto?.subtle) {
          setError("Private messaging requires a secure HTTPS or localhost connection.");
          setAuthState("ready");
          return;
        }

        const loaded = await loadThreads();
        if (!loaded || cancelled) return;

        const identity = await loadOrCreateDeviceIdentity(loaded.userId);
    if (cancelled) return;
    setMyIdentity(identity);

    const existingServerKey =
      loaded.list
        .map((t) =>
          t.participantA.id === loaded.userId
            ? t.participantA.e2eePublicKey
            : t.participantB.e2eePublicKey
        )
        .find((k): k is string => Boolean(k)) ?? null;

    if (existingServerKey && existingServerKey !== identity.publicKeyB64) {
      setKeyMismatchPending(true);
    } else {
      const keyRes = await fetch("/api/chat/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicKeyB64: identity.publicKeyB64 }),
      });
      if (!keyRes.ok) {
        throw new Error("Could not register your device encryption key. Please retry.");
      }
    }

        let targetThreadId = loaded.list[0]?.id ?? null;

        if (listingIdParam && listingHandledRef.current !== listingIdParam) {
          listingHandledRef.current = listingIdParam;
          const createRes = await fetch("/api/chat/threads", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ listingId: listingIdParam }),
          });
          const createData = (await createRes.json().catch(() => ({}))) as {
            thread?: { id: string };
            error?: string;
          };
          if (createRes.ok && createData.thread?.id) {
            targetThreadId = createData.thread.id;
            const refreshed = await loadThreads();
            if (!cancelled && refreshed) {
              setActiveThreadId(targetThreadId);
            }
            return;
          } else if (createData.error && !cancelled) {
            setInfoNotice(createData.error);
          }
        }

        if (!cancelled && targetThreadId) {
          setActiveThreadId((prev) => prev ?? targetThreadId);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not initialize private messaging.");
          setAuthState("ready");
        }
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [listingIdParam, loadThreads]);

  const activeThreadKeyId = activeThread?.id ?? null;
  const activePeerPubKey = activePeer?.e2eePublicKey ?? null;

  // 2. Derive ECDH P-256 -> AES-256-GCM shared key whenever active thread or peer key changes
  useEffect(() => {
    let cancelled = false;
    setSharedKey(null);
    setPeerKeyFingerprint(null);

    if (!activeThreadKeyId || !activePeerPubKey || !myIdentity) {
      return;
    }

    const peerPubB64 = activePeerPubKey;
    const threadSalt = `nivas-thread-${activeThreadKeyId}`;
    

    async function derive() {
      try {
        const peerPubKey = await importPeerPublicKey(peerPubB64);
        const derived = await deriveSharedAesKey(
          myIdentity!.keyPair.privateKey,
          peerPubKey,
          threadSalt
        );
        const rawBytes = Uint8Array.from(atob(peerPubB64), (c) => c.charCodeAt(0));
        const digest = await window.crypto.subtle.digest("SHA-256", rawBytes);
        const fp = Array.from(new Uint8Array(digest))
          .slice(0, 6)
          .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
          .join(":");

        if (!cancelled) {
          setSharedKey(derived);
          setPeerKeyFingerprint(fp);
        }
      } catch {
        if (!cancelled) {
          setError("Could not establish shared encryption key for this thread.");
        }
      }
    }

    void derive();
    return () => {
      cancelled = true;
    };
  }, [activeThreadKeyId, activePeerPubKey, myIdentity]);

  // 3. Fetch & decrypt messages for the active thread (with 4s live polling)
  const fetchAndDecryptMessages = useCallback(async () => {
    if (!activeThreadId || !currentUserId) return;

    const res = await fetch(`/api/chat/threads/${encodeURIComponent(activeThreadId)}/messages`, {
      cache: "no-store",
    });
    if (!res.ok) return;

    const data = (await res.json().catch(() => ({}))) as { messages?: WireMessageRecord[] };
    const wireList = Array.isArray(data.messages) ? data.messages : [];

    const decrypted: DecryptedChatMessage[] = await Promise.all(
      wireList.map(async (item) => {
        const wire: EncryptedPayload = {
          ciphertext: item.ciphertext,
          iv: item.iv,
          authTag: item.authTag,
          senderKeyFingerprint: item.senderKeyFingerprint,
        };
        const timestamp = new Date(item.createdAt).toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        });

        if (!sharedKey) {
          return {
            id: item.id,
            senderId: item.senderId,
            isYou: item.senderId === currentUserId,
            timestamp,
            text: "[Encrypted message — waiting for key sync]",
            wire,
            integrityStatus: "undecryptable" as const,
          };
        }

        try {
          const plaintext = await decryptMessage({ payload: wire, aesKey: sharedKey });
          return {
            id: item.id,
            senderId: item.senderId,
            isYou: item.senderId === currentUserId,
            timestamp,
            text: plaintext,
            wire,
            integrityStatus: "verified" as const,
          };
        } catch {
          return {
            id: item.id,
            senderId: item.senderId,
            isYou: item.senderId === currentUserId,
            timestamp,
            text: "[Encrypted with a previous device key]",
            wire,
            integrityStatus: "undecryptable" as const,
          };
        }
      })
    );

    setMessages(decrypted);
  }, [activeThreadId, currentUserId, sharedKey]);

  useEffect(() => {
    if (authState !== "ready") return;

    const syncAll = async () => {
      const refreshed: { userId: string; list: ThreadItem[] } | null = await loadThreads().catch(
        () => null
      );
      const firstThreadId = refreshed?.list[0]?.id;
      if (firstThreadId) {
        setActiveThreadId((prev) => prev ?? firstThreadId);
      }
      if (activeThreadId) {
        await fetchAndDecryptMessages();
      }
    };

    void syncAll();
    const timer = window.setInterval(() => {
      void syncAll();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [activeThreadId, authState, fetchAndDecryptMessages, loadThreads]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length]);

  const handleActivateNewDeviceKey = async () => {
    if (!myIdentity || activatingKey) return;
    setActivatingKey(true);
    setError(null);
    try {
      const keyRes = await fetch("/api/chat/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicKeyB64: myIdentity.publicKeyB64 }),
      });
      if (!keyRes.ok) {
        throw new Error("Could not activate encryption on this device. Please try again.");
      }
      setKeyMismatchPending(false);
      await loadThreads();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update device key.");
    } finally {
      setActivatingKey(false);
    }
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || !sharedKey || !myIdentity || !activeThreadId || sending) return;

    setError(null);
    setSending(true);
    try {
      const wire = await encryptMessage({
        plaintext: trimmed,
        aesKey: sharedKey,
        senderKeyFingerprint: myIdentity.fingerprint,
      });

      const res = await fetch(`/api/chat/threads/${encodeURIComponent(activeThreadId)}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(wire),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Message could not be sent.");
        return;
      }

      setDraft("");
      await fetchAndDecryptMessages();
    } catch {
      setError("Network error while sending encrypted message.");
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(draft);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(draft);
    }
  };

  const runIntegrityProof = async () => {
    const latest = messages[messages.length - 1];
    if (!latest || !sharedKey) return;

    const flipped = latest.wire.ciphertext[0] === "A" ? "B" : "A";
    const tampered: EncryptedPayload = {
      ...latest.wire,
      ciphertext: flipped + latest.wire.ciphertext.slice(1),
    };

    try {
      await decryptMessage({ payload: tampered, aesKey: sharedKey });
      setTamperCheckResult("Unexpectedly decrypted.");
    } catch {
      setTamperCheckResult(
        "Passed: Altering 1 byte of ciphertext caused AES-256-GCM to reject the message automatically."
      );
    }
  };

  if (authState === "loading") {
    return (
      <div className="liquid-panel" style={{ padding: "42px 24px", textAlign: "center", marginTop: "28px" }}>
        <p style={{ margin: 0, color: "var(--ink-soft)" }}>
          Initializing your device E2EE keys and encrypted threads...
        </p>
      </div>
    );
  }

  if (authState === "unauthenticated") {
    return (
      <div
        className="liquid-panel"
        style={{
          padding: "36px 28px",
          marginTop: "28px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "18px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <strong style={{ display: "block", fontSize: "20px", fontFamily: "var(--display)", fontWeight: 400 }}>
            Sign In to Open End-to-End Encrypted Messages
          </strong>
          <p style={{ margin: "6px 0 0", fontSize: "14.5px", color: "var(--ink-soft)" }}>
            Your browser generates a non-extractable ECDH P-256 keypair tied to your verified Nivas
            account. Server never sees plaintext.
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <Link href="/auth?mode=login" className="btn-ghost">
            Log In
          </Link>
          <Link href="/auth?mode=register" className="btn-seal">
            Sign Up
          </Link>
        </div>
      </div>
    );
  }

  const latestMessage = messages[messages.length - 1];
  const channelReady = Boolean(sharedKey && activeThread && activePeer);

  return (
    <div style={{ marginTop: "28px", display: "grid", gap: "20px" }}>
      {infoNotice ? (
        <div className="liquid-panel" style={{ padding: "14px 18px", fontSize: "14px", color: "var(--earth)" }}>
          {infoNotice}
        </div>
      ) : null}

      {keyMismatchPending ? (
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
          <span style={{ fontSize: "13.5px", color: "var(--ink)" }}>
            New device detected. Activating encryption here will let you send new messages,
            but older messages encrypted for your previous device cannot be decrypted here.
          </span>
          <button
            type="button"
            className="btn-seal"
            disabled={activatingKey}
            onClick={() => void handleActivateNewDeviceKey()}
          >
            {activatingKey ? "Activating..." : "Activate This Device"}
          </button>
        </div>
      ) : null}

      {error && threads.length === 0 ? (
        <div
          className="liquid-panel"
          role="alert"
          style={{
            padding: "16px 20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: "14px", color: "var(--seal)" }}>{error}</span>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
        </div>
      ) : null}

      {threads.length === 0 ? (
        <div className="liquid-panel" style={{ padding: "48px 24px", textAlign: "center" }}>
          <p style={{ margin: 0, fontSize: "20px", color: "var(--ink)" }}>
            No encrypted conversations yet.
          </p>
          <p style={{ margin: "8px auto 0", maxWidth: "460px", fontSize: "15px", color: "var(--ink-soft)" }}>
            Your device E2EE public key is now registered. Open any verified sanctuary and click{" "}
            <strong>Message Host Privately</strong> to start a zero-knowledge thread.
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center", marginTop: "18px", flexWrap: "wrap" }}>
            <Link href="/sanctuaries" className="btn-seal motion-anticipate">
              Explore Sanctuaries →
            </Link>
            <Link href="/match" className="btn-ghost">
              Rank By Lifestyle
            </Link>
          </div>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 280px) 1fr", gap: "20px", alignItems: "start" }}>
          {/* Left: Active Encrypted Threads List */}
          <aside className="liquid-panel" style={{ padding: "16px", display: "grid", gap: "10px" }}>
            <span className="field-label" style={{ padding: "4px 6px" }}>
              Encrypted Threads ({threads.length})
            </span>
            {threads.map((thread) => {
              const peer =
                thread.participantA.id === currentUserId
                  ? thread.participantB
                  : thread.participantA;
              const isActive = thread.id === activeThreadId;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => setActiveThreadId(thread.id)}
                  style={{
                    textAlign: "left",
                    padding: "12px 14px",
                    borderRadius: "14px",
                    cursor: "pointer",
                    background: isActive ? "var(--ink)" : "var(--paper)",
                    color: isActive ? "var(--paper-elevated)" : "var(--ink)",
                    border: "1px solid var(--hairline-strong)",
                    display: "grid",
                    gap: "4px",
                  }}
                >
                  <strong style={{ fontSize: "15px", fontWeight: 500 }}>{peer.fullName}</strong>
                  <span style={{ fontSize: "12px", opacity: 0.78 }}>
                    {thread.listing
                      ? `${thread.listing.city} · ₹${thread.listing.rentInr.toLocaleString("en-IN")}/mo`
                      : peer.role}
                  </span>
                </button>
              );
            })}
          </aside>

          {/* Right: Active E2EE Chat Window */}
          <div className="liquid-chat-shell">
            <div className="liquid-chat-ambient" aria-hidden="true" />

            <div className="liquid-chat-header">
              <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                <div className="liquid-avatar" aria-hidden="true">
                  {(activePeer?.fullName?.[0] ?? "N").toUpperCase()}
                  <span className="liquid-status-dot" />
                </div>
                <div>
                  <strong
                    style={{
                      display: "block",
                      fontFamily: "var(--display)",
                      fontSize: "25px",
                      fontWeight: 400,
                      lineHeight: 1.08,
                    }}
                  >
                    {activePeer?.fullName ?? "Verified Member"}
                  </strong>
                  <span style={{ fontSize: "13px", color: "var(--ink-soft)" }}>
                    {activeThread?.listing
                      ? `${activeThread.listing.title} · ${activeThread.listing.city} · ₹${activeThread.listing.rentInr.toLocaleString("en-IN")}/mo`
                      : `${activePeer?.role ?? "Member"} · Direct Conversation`}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setTamperCheckResult(null);
                  setSecurityModalOpen(true);
                }}
                className="liquid-lock-pill"
                title="View end-to-end encryption details"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <rect x="4" y="11" width="16" height="10" rx="3" />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
                {channelReady ? "End-to-End Encrypted" : "Awaiting Peer Key"}
              </button>
            </div>

            <div className="liquid-chat-stream">
              <div className="liquid-chat-notice">
                {channelReady
                  ? `Messages stay private between you and ${activePeer?.fullName} — encrypted with AES-256-GCM before leaving your device.`
                  : `${activePeer?.fullName ?? "This member"} has not opened Messages yet to register their E2EE public key. Once they open /chat, encryption activates automatically.`}
              </div>

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`liquid-bubble-wrap ${msg.isYou ? "is-you" : "is-host"}`}
                >
                  <div className={`liquid-bubble ${msg.isYou ? "is-you" : "is-host"}`}>
                    <p style={{ margin: 0, fontSize: "16px", lineHeight: 1.56 }}>{msg.text}</p>
                  </div>
                  <div className={`liquid-bubble-meta ${msg.isYou ? "is-you" : "is-host"}`}>
                    {msg.isYou ? "You" : activePeer?.fullName ?? "Host"} · {msg.timestamp}
                  </div>
                </div>
              ))}
              <div ref={listEndRef} />
            </div>

            <div className="liquid-chat-composer">
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {QUICK_REPLIES.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={!channelReady || sending}
                    onClick={() => void sendMessage(prompt)}
                    className="liquid-chip"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
              
              {activePeer && !activePeer.e2eePublicKey ? (
        <p
          role="status"
          style={{
            margin: 0,
            padding: "8px 12px",
            background: "var(--paper-elevated)",
            border: "1px solid var(--hairline)",
            fontSize: "13px",
            color: "var(--ink-soft)",
          }}
        >
          Waiting for {activePeer.fullName} to open Nivas Chat once to activate end-to-end
          encryption. Messaging will unlock automatically.
        </p>
      ) : null}
      
              {error ? (
                <p role="alert" style={{ margin: 0, color: "var(--seal)", fontSize: "14px" }}>
                  {error}
                </p>
              ) : null}

              <form onSubmit={handleSubmit} className="liquid-input-dock">
                <textarea
                  aria-label="Write a message"
                  rows={1}
                  placeholder={
                    channelReady
                      ? `Write an encrypted message to ${activePeer?.fullName ?? "host"}...`
                      : "Waiting for peer to open Messages..."
                  }
                  className="liquid-textarea"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={!channelReady || sending}
                />
                <button
                  type="submit"
                  disabled={!channelReady || sending || draft.trim().length === 0}
                  className="btn-seal motion-anticipate liquid-send-btn"
                >
                  {sending ? "Encrypting..." : "Send"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Security Verification & Tamper Proof Modal */}
      {securityModalOpen ? (
        <div
          className="flip-spotlight-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="security-sheet-title"
          onClick={() => setSecurityModalOpen(false)}
        >
          <div className="flip-spotlight-stage" onClick={(e) => e.stopPropagation()}>
            <div className="flip-spotlight-card">
              <div className="flip-spotlight-tilt" style={{ padding: "clamp(24px, 4vw, 36px)" }}>
                <div style={{ position: "relative", zIndex: 2, display: "grid", gap: "18px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <p className="eyebrow" id="security-sheet-title">
                      Encryption & Safety Code
                    </p>
                    <button type="button" className="btn-ghost" onClick={() => setSecurityModalOpen(false)}>
                      Close
                    </button>
                  </div>

                  <p style={{ margin: 0, fontSize: "15.5px", color: "var(--ink-soft)" }}>
                    Protected using browser-native ECDH P-256 key agreement and AES-256-GCM
                    authenticated encryption. Private keys stay non-extractable in your browser
                    IndexedDB.
                  </p>

                  <div
                    style={{
                      display: "grid",
                      gap: "10px",
                      padding: "16px",
                      borderRadius: "18px",
                      background: "var(--paper)",
                      border: "1px solid var(--hairline)",
                      fontSize: "13px",
                    }}
                  >
                    <div>
                      <span className="field-label">Your Safety Code</span>
                      <code style={{ display: "block", marginTop: "3px", color: "var(--earth)" }}>
                        {myIdentity?.fingerprint ?? "—"}
                      </code>
                    </div>
                    <div>
                      <span className="field-label">{activePeer?.fullName ?? "Peer"} Safety Code</span>
                      <code style={{ display: "block", marginTop: "3px" }}>
                        {peerKeyFingerprint ?? "Not registered yet"}
                      </code>
                    </div>
                  </div>

                  {latestMessage ? (
                    <div
                      style={{
                        padding: "14px",
                        borderRadius: "16px",
                        background: "var(--paper-deep)",
                        border: "1px dashed var(--hairline-strong)",
                        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                        fontSize: "11px",
                        overflowWrap: "anywhere",
                        color: "var(--ink-soft)",
                      }}
                    >
                      <strong
                        style={{
                          display: "block",
                          fontFamily: "var(--sans)",
                          fontSize: "10px",
                          letterSpacing: "0.14em",
                          textTransform: "uppercase",
                          marginBottom: "6px",
                        }}
                      >
                        Latest Encrypted Wire Payload (Server View):
                      </strong>
                      <div>ciphertext: "{latestMessage.wire.ciphertext}"</div>
                      <div>iv: "{latestMessage.wire.iv}"</div>
                    </div>
                  ) : null}

                  {tamperCheckResult ? (
                    <p role="status" style={{ margin: 0, fontSize: "14px", color: "var(--earth)", fontStyle: "italic" }}>
                      {tamperCheckResult}
                    </p>
                  ) : null}

                  <div>
                    <button
                      type="button"
                      disabled={!latestMessage || !sharedKey}
                      className="btn-ghost"
                      onClick={() => void runIntegrityProof()}
                    >
                      Run Tamper-Resistance Check
                    </button>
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

export function EncryptedChatStudio() {
  return (
    <Suspense
      fallback={
        <div className="liquid-panel" style={{ padding: "42px 24px", textAlign: "center", marginTop: "28px" }}>
          <p style={{ margin: 0, color: "var(--ink-soft)" }}>Loading private messaging...</p>
        </div>
      }
    >
      <EncryptedChatStudioInner />
    </Suspense>
  );
}

// UPSTASH_REDIS_REST_URL="https://profound-mite-222091.upstash.io"
// UPSTASH_REDIS_REST_TOKEN="gQAAAAAAA2OLAAIgcDE4NTY2NWJhZGUwZGI0MDE0Yjc2Y2ZjYTM1MmYwNWU2OA"