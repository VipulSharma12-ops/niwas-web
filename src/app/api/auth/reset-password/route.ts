import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { consumeAuthToken } from "@/lib/security/auth-tokens";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { hashPassword } from "@/lib/security/password";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { hashClientIp } from "@/lib/security/session";

const ResetPasswordSchema = z.object({
  token: z.string().trim().min(32, "Invalid reset token").max(256),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .max(128)
    .regex(/[A-Z]/, "Include at least one uppercase letter")
    .regex(/[a-z]/, "Include at least one lowercase letter")
    .regex(/[0-9]/, "Include at least one number"),
});

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "auth_reset_password",
    identifier: hashClientIp(ip),
    limit: 5,
    windowSec: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many reset attempts. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ResetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Password does not meet security requirements.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  try {
    const consumed = await consumeAuthToken({
      rawToken: parsed.data.token,
      type: "PASSWORD_RESET",
    });

    if (!consumed) {
      return NextResponse.json(
        { error: "This password reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: consumed.userId },
      select: { id: true, erasedAt: true },
    });

    if (!user || user.erasedAt) {
      return NextResponse.json(
        { error: "This password reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const now = new Date();

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    await writeAuditLog({
      actorId: user.id,
      action: "AUTH_PASSWORD_RESET_COMPLETED",
      resourceType: "User",
      resourceId: user.id,
      ip,
    });

    return NextResponse.json({
      ok: true,
      message:
        "Your password has been updated and all previous sessions were signed out. Sign in with your new password.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to reset password right now." },
      { status: 503 }
    );
  }
}