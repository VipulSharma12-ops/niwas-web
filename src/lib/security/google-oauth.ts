import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { getAppBaseUrl } from "@/lib/email/mailer";

export const GOOGLE_STATE_COOKIE = "nivas_google_oauth_state";
export const GOOGLE_PENDING_COOKIE = "nivas_google_pending";

export interface GooglePendingPayload {
  googleId: string;
  email: string;
  fullName: string;
  exp: number;
}

export function getGoogleOAuthConfig(request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;

  const reqOrigin = new URL(request.url).origin;
  const isLocal =
    reqOrigin.startsWith("http://localhost:") || reqOrigin.startsWith("http://127.0.0.1:");
  const baseUrl = isLocal ? reqOrigin : getAppBaseUrl();

  return {
    clientId,
    clientSecret,
    baseUrl,
    redirectUri: `${baseUrl}/api/auth/google/callback`,
  };
}

function getSigningKey(clientSecret: string): Buffer {
  return createHash("sha256")
    .update(`nivas-google-pending-v1:${clientSecret}`)
    .digest();
}

export function signPendingGoogleUser(
  payload: Omit<GooglePendingPayload, "exp">,
  clientSecret: string
): string {
  const fullPayload: GooglePendingPayload = {
    ...payload,
    exp: Date.now() + 10 * 60 * 1000, // 10 minutes
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = createHmac("sha256", getSigningKey(clientSecret))
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyPendingGoogleUser(
  token: string,
  clientSecret: string
): GooglePendingPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = createHmac("sha256", getSigningKey(clientSecret))
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as GooglePendingPayload;

    if (
      !parsed ||
      typeof parsed.googleId !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.fullName !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Date.now()
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}