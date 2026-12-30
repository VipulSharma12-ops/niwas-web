"use client";

export interface LocalIdentity {
  keyPair: CryptoKeyPair;
  publicKeyB64: string;
  fingerprint: string;
}

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  authTag: string;
  senderKeyFingerprint: string;
}

const AES_TAG_BYTES = 16;
const HKDF_INFO = "nivas-e2ee-chat-v1";

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function computeKeyFingerprint(spkiBytes: Uint8Array): Promise<string> {
  const digest = await window.crypto.subtle.digest("SHA-256", toExactArrayBuffer(spkiBytes));
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 10)
    .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
    .join("");
  return hex.match(/.{1,4}/g)?.join("-") ?? hex;
}

export async function generateE2eeIdentity(): Promise<LocalIdentity> {
  const keyPair = await window.crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    false, // Private key is non-extractable in memory
    ["deriveBits"]
  );

  const spkiBuffer = await window.crypto.subtle.exportKey("spki", keyPair.publicKey);
  const spkiBytes = new Uint8Array(spkiBuffer);

  return {
    keyPair,
    publicKeyB64: bytesToBase64(spkiBytes),
    fingerprint: await computeKeyFingerprint(spkiBytes),
  };
}

export async function importPeerPublicKey(publicKeyB64: string): Promise<CryptoKey> {
  const spkiBytes = base64ToBytes(publicKeyB64);
  return window.crypto.subtle.importKey(
    "spki",
    toExactArrayBuffer(spkiBytes),
    { name: "ECDH", namedCurve: "P-256" },
    true,
    []
  );
}

export async function deriveSharedAesKey(
  ownPrivateKey: CryptoKey,
  peerPublicKey: CryptoKey,
  threadSalt: string
): Promise<CryptoKey> {
  const sharedBits = await window.crypto.subtle.deriveBits(
    { name: "ECDH", public: peerPublicKey },
    ownPrivateKey,
    256
  );

  const hkdfBaseKey = await window.crypto.subtle.importKey(
    "raw",
    sharedBits,
    "HKDF",
    false,
    ["deriveKey"]
  );

  const encoder = new TextEncoder();
  return window.crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: toExactArrayBuffer(encoder.encode(threadSalt)),
      info: toExactArrayBuffer(encoder.encode(HKDF_INFO)),
    },
    hkdfBaseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptMessage(params: {
  plaintext: string;
  aesKey: CryptoKey;
  senderKeyFingerprint: string;
}): Promise<EncryptedPayload> {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(params.plaintext);

  const encryptedBuffer = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: toExactArrayBuffer(iv), tagLength: AES_TAG_BYTES * 8 },
    params.aesKey,
    toExactArrayBuffer(encoded)
  );

  const combined = new Uint8Array(encryptedBuffer);
  const ciphertextBytes = combined.slice(0, combined.length - AES_TAG_BYTES);
  const authTagBytes = combined.slice(combined.length - AES_TAG_BYTES);

  return {
    ciphertext: bytesToBase64(ciphertextBytes),
    iv: bytesToBase64(iv),
    authTag: bytesToBase64(authTagBytes),
    senderKeyFingerprint: params.senderKeyFingerprint,
  };
}

export async function decryptMessage(params: {
  payload: EncryptedPayload;
  aesKey: CryptoKey;
}): Promise<string> {
  const iv = base64ToBytes(params.payload.iv);
  const ciphertextBytes = base64ToBytes(params.payload.ciphertext);
  const authTagBytes = base64ToBytes(params.payload.authTag);

  const combined = new Uint8Array(ciphertextBytes.length + authTagBytes.length);
  combined.set(ciphertextBytes, 0);
  combined.set(authTagBytes, ciphertextBytes.length);

  const decryptedBuffer = await window.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toExactArrayBuffer(iv), tagLength: AES_TAG_BYTES * 8 },
    params.aesKey,
    toExactArrayBuffer(combined)
  );

  return new TextDecoder().decode(decryptedBuffer);
}