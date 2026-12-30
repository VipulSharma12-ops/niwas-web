import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { getClientIp, getUserAgent } from "@/lib/security/csrf";
import {
  getGoogleOAuthConfig,
  GOOGLE_PENDING_COOKIE,
  GOOGLE_STATE_COOKIE,
  safeEqualStrings,
  signPendingGoogleUser,
} from "@/lib/security/google-oauth";
import { createSession } from "@/lib/security/session";

interface GoogleTokenResponse {
  access_token?: string;
}

interface GoogleUserInfo {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

function redirectWithError(baseUrl: string, code: string) {
  const response = NextResponse.redirect(
    new URL(`/auth?mode=login&error=${encodeURIComponent(code)}`, baseUrl)
  );
  response.cookies.delete(GOOGLE_STATE_COOKIE);
  return response;
}

export async function GET(request: Request) {
  const config = getGoogleOAuthConfig(request);
  if (!config) {
    return NextResponse.redirect(
      new URL("/auth?mode=login&error=google_not_configured", request.url)
    );
  }

  const url = new URL(request.url);
  const oauthError = url.searchParams.get("error");
  const code = url.searchParams.get("code")?.trim();
  const state = url.searchParams.get("state")?.trim();

  if (oauthError) {
    return redirectWithError(config.baseUrl, "google_cancelled");
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(GOOGLE_STATE_COOKIE)?.value;

  if (!code || !state || !expectedState || !safeEqualStrings(state, expectedState)) {
    return redirectWithError(config.baseUrl, "google_invalid_state");
  }

  try {
    // 1. Exchange authorization code for Google access token
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return redirectWithError(config.baseUrl, "google_token_failed");
    }

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenData.access_token) {
      return redirectWithError(config.baseUrl, "google_token_failed");
    }

    // 2. Fetch verified Google profile
    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!profileRes.ok) {
      return redirectWithError(config.baseUrl, "google_profile_failed");
    }

    const profile = (await profileRes.json()) as GoogleUserInfo;
    const googleId = profile.sub?.trim();
    const email = profile.email?.trim().toLowerCase();
    const fullName = (profile.name?.trim() || email?.split("@")[0] || "Nivas Member").slice(0, 80);

    if (!googleId || !email || profile.email_verified !== true) {
      return redirectWithError(config.baseUrl, "google_email_unverified");
    }

    const ip = getClientIp(request);

    // 3. Check if returning user (by googleId OR existing email)
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ googleId }, { email }],
      },
      select: {
        id: true,
        googleId: true,
        verificationTier: true,
        erasedAt: true,
      },
    });

    if (existing) {
      if (existing.erasedAt) {
        return redirectWithError(config.baseUrl, "account_erased");
      }

      const needsUpdate =
        existing.googleId !== googleId || existing.verificationTier === "UNVERIFIED";

      if (needsUpdate) {
        await prisma.user.update({
          where: { id: existing.id },
          data: {
            ...(existing.googleId ? {} : { googleId }),
            ...(existing.verificationTier === "UNVERIFIED"
              ? { verificationTier: "EMAIL_VERIFIED" }
              : {}),
          },
        });
      }

      await createSession({
        userId: existing.id,
        ip,
        userAgent: getUserAgent(request),
      });

      await writeAuditLog({
        actorId: existing.id,
        action: "AUTH_GOOGLE_LOGIN",
        resourceType: "Session",
        resourceId: existing.id,
        ip,
      });

      const response = NextResponse.redirect(new URL("/dashboard", config.baseUrl));
      response.cookies.delete(GOOGLE_STATE_COOKIE);
      response.cookies.delete(GOOGLE_PENDING_COOKIE);
      return response;
    }

    // 4. First-time Google user: collect explicit India DPDP 18+ consent before account creation
    const pendingToken = signPendingGoogleUser(
      { googleId, email, fullName },
      config.clientSecret
    );

    const response = NextResponse.redirect(new URL("/auth/google-consent", config.baseUrl));
    response.cookies.delete(GOOGLE_STATE_COOKIE);
    response.cookies.set(GOOGLE_PENDING_COOKIE, pendingToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });
    return response;
  } catch {
    return redirectWithError(config.baseUrl, "google_unavailable");
  }
}