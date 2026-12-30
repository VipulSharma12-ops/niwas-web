import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { sendVerificationEmail } from "@/lib/email/mailer";
import { writeAuditLog } from "@/lib/security/audit";
import { issueAuthToken } from "@/lib/security/auth-tokens";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedUser, hashClientIp } from "@/lib/security/session";

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "auth_resend_verify",
    identifier: hashClientIp(ip),
    limit: 3,
    windowSec: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Please wait a few minutes before requesting another verification email." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const sessionUser = await getAuthenticatedUser().catch(() => null);
  if (!sessionUser) {
    return NextResponse.json(
      { error: "Sign in to request a verification email." },
      { status: 401 }
    );
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        email: true,
        fullName: true,
        verificationTier: true,
        erasedAt: true,
      },
    });

    if (!dbUser || dbUser.erasedAt) {
      return NextResponse.json({ error: "Account not available." }, { status: 404 });
    }

    if (dbUser.verificationTier !== "UNVERIFIED") {
      return NextResponse.json({
        ok: true,
        alreadyVerified: true,
        message: "Your email address is already verified.",
      });
    }

    const { rawToken } = await issueAuthToken({
      userId: dbUser.id,
      type: "EMAIL_VERIFY",
      ttlMinutes: 24 * 60,
    });

    const emailResult = await sendVerificationEmail({
      to: dbUser.email,
      fullName: dbUser.fullName,
      rawToken,
    });

    await writeAuditLog({
      actorId: dbUser.id,
      action: "AUTH_VERIFICATION_RESENT",
      resourceType: "User",
      resourceId: dbUser.id,
      ip,
      metadata: { emailSent: emailResult.sent },
    });

    if (!emailResult.sent) {
      return NextResponse.json(
        { error: "Verification email could not be delivered right now. Try again shortly." },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "A fresh verification link has been sent to your email.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to send verification email right now." },
      { status: 503 }
    );
  }
}