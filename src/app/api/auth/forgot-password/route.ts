import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { sendPasswordResetEmail } from "@/lib/email/mailer";
import { writeAuditLog } from "@/lib/security/audit";
import { issueAuthToken } from "@/lib/security/auth-tokens";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { hashClientIp } from "@/lib/security/session";

const ForgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(160),
});

const NEUTRAL_RESPONSE = {
  ok: true,
  message: "If an account exists for that email, a password reset link has been sent.",
};

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "auth_forgot_password",
    identifier: hashClientIp(ip),
    limit: 5,
    windowSec: 900,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many reset requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ForgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, email: true, fullName: true, erasedAt: true },
    });

    if (user && !user.erasedAt) {
      const { rawToken } = await issueAuthToken({
        userId: user.id,
        type: "PASSWORD_RESET",
        ttlMinutes: 15,
      });

      const emailResult = await sendPasswordResetEmail({
        to: user.email,
        fullName: user.fullName,
        rawToken,
      });

      await writeAuditLog({
        actorId: user.id,
        action: "AUTH_PASSWORD_RESET_REQUESTED",
        resourceType: "User",
        resourceId: user.id,
        ip,
        metadata: { emailSent: emailResult.sent },
      });
    }

    return NextResponse.json(NEUTRAL_RESPONSE, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Password recovery is temporarily unavailable." },
      { status: 503 }
    );
  }
}