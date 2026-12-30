import "server-only";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";

export const SESSION_COOKIE_NAME = "nivas_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: "SEEKER" | "OWNER" | "ADMIN";
  verificationTier: "UNVERIFIED" | "EMAIL_VERIFIED" | "KYC_ATTESTED";
  createdAt: Date;
}

export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function hashClientIp(ip: string): string {
  const pepper = process.env.SESSION_SECRET || "nivas-local-dev-ip-pepper-change-in-prod";
  return createHmac("sha256", pepper).update(ip.trim().toLowerCase()).digest("hex").slice(0, 32);
}

export async function createSession(params: {
  userId: string;
  ip: string;
  userAgent: string;
}): Promise<void> {
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: {
      userId: params.userId,
      tokenHash,
      ipHash: hashClientIp(params.ip),
      userAgent: params.userAgent.slice(0, 240),
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken || rawToken.length < 32) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          verificationTier: true,
          erasedAt: true,
          createdAt: true,
        },
      },
    },
  });

  if (!session || session.revokedAt || session.expiresAt <= new Date() || session.user.erasedAt) {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    fullName: session.user.fullName,
    role: session.user.role,
    verificationTier: session.user.verificationTier,
    createdAt: session.user.createdAt,
  };
}

export async function revokeCurrentSession(): Promise<string | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  let revokedUserId: string | null = null;

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    const existing = await prisma.session.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, revokedAt: true },
    });

    if (existing && !existing.revokedAt) {
      await prisma.session.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      });
      revokedUserId = existing.userId;
    }
  }

  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return revokedUserId;
}