import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getClientIp } from "@/lib/security/csrf";
import {
  getGoogleOAuthConfig,
  GOOGLE_STATE_COOKIE,
} from "@/lib/security/google-oauth";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { hashClientIp } from "@/lib/security/session";

export async function GET(request: Request) {
  const config = getGoogleOAuthConfig(request);
  if (!config) {
    return NextResponse.redirect(
      new URL("/auth?mode=login&error=google_not_configured", request.url)
    );
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "auth_google_start",
    identifier: hashClientIp(ip),
    limit: 20,
    windowSec: 300,
  });

  if (!rate.allowed) {
    return NextResponse.redirect(
      new URL("/auth?mode=login&error=rate_limited", config.baseUrl)
    );
  }

  const state = randomBytes(24).toString("hex");
  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", config.clientId);
  googleAuthUrl.searchParams.set("redirect_uri", config.redirectUri);
  googleAuthUrl.searchParams.set("response_type", "code");
  googleAuthUrl.searchParams.set("scope", "openid email profile");
  googleAuthUrl.searchParams.set("state", state);
  googleAuthUrl.searchParams.set("prompt", "select_account");

  const response = NextResponse.redirect(googleAuthUrl);
  response.cookies.set(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  return response;
}