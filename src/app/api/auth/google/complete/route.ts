import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp, getUserAgent } from "@/lib/security/csrf";
import {
  getGoogleOAuthConfig,
  GOOGLE_PENDING_COOKIE,
  verifyPendingGoogleUser,
} from "@/lib/security/google-oauth";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSession, hashClientIp } from "@/lib/security/session";

const CompleteGoogleSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(80),
  role: z.enum(["SEEKER", "OWNER"]).default("SEEKER"),
  isAdultConfirmed: z.literal(true, {
    error: "You must confirm that you are 18 years or older to create a Nivas account.",
  }),
  acceptedPrivacyNotice: z.literal(true, {
    error: "Explicit India DPDP Privacy Notice consent is required",
  }),
  acceptedTerms: z.literal(true, {
    error: "Explicit Terms of Service acceptance is required",
  }),
});

export async function GET(request: Request) {
  const config = getGoogleOAuthConfig(request);
  if (!config) {
    return NextResponse.json({ error: "Google Sign-In is not configured." }, { status: 503 });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(GOOGLE_PENDING_COOKIE)?.value;
  if (!token) {
    return NextResponse.json(
      { error: "Your Google sign-up session expired. Please continue with Google again." },
      { status: 401 }
    );
  }

  const pending = verifyPendingGoogleUser(token, config.clientSecret);
  if (!pending) {
    return NextResponse.json(
      { error: "Your Google sign-up session expired. Please continue with Google again." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    email: pending.email,
    fullName: pending.fullName,
  });
}

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const config = getGoogleOAuthConfig(request);
  if (!config) {
    return NextResponse.json({ error: "Google Sign-In is not configured." }, { status: 503 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "auth_google_complete",
    identifier: hashClientIp(ip),
    limit: 6,
    windowSec: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many sign-up attempts. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(GOOGLE_PENDING_COOKIE)?.value;
  const pending = token ? verifyPendingGoogleUser(token, config.clientSecret) : null;

  if (!pending) {
    return NextResponse.json(
      { error: "Your Google sign-up session expired. Please continue with Google again." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CompleteGoogleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ googleId: pending.googleId }, { email: pending.email }],
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "An account already exists for this Google email. Try logging in with Google." },
        { status: 409 }
      );
    }

    const ipHash = hashClientIp(ip);

    const user = await prisma.user.create({
      data: {
        googleId: pending.googleId,
        email: pending.email,
        fullName: parsed.data.fullName,
        passwordHash: null,
        role: parsed.data.role,
        verificationTier: "EMAIL_VERIFIED",
        consents: {
          create: [
            {
              purpose: "AGE_18_PLUS_ATTESTATION",
              version: "2026-12-v1",
              granted: true,
              ipHash,
            },
            {
              purpose: "CORE_HOUSING_ACCOUNT",
              version: "2026-12-v1",
              granted: true,
              ipHash,
            },
            {
              purpose: "TERMS_OF_SERVICE",
              version: "2026-12-v1",
              granted: true,
              ipHash,
            },
          ],
        },
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        verificationTier: true,
        createdAt: true,
      },
    });

    await createSession({
      userId: user.id,
      ip,
      userAgent: getUserAgent(request),
    });

    await writeAuditLog({
      actorId: user.id,
      action: "AUTH_GOOGLE_REGISTER",
      resourceType: "User",
      resourceId: user.id,
      ip,
      metadata: { role: user.role },
    });

    const response = NextResponse.json({ ok: true, user }, { status: 201 });
    response.cookies.delete(GOOGLE_PENDING_COOKIE);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to complete Google sign-up right now." },
      { status: 503 }
    );
  }
}