import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { consumeAuthToken } from "@/lib/security/auth-tokens";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { hashClientIp } from "@/lib/security/session";

const VerifyEmailSchema = z.object({
  token: z.string().trim().min(32, "Invalid verification token").max(256),
});

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "auth_verify_email",
    identifier: hashClientIp(ip),
    limit: 10,
    windowSec: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many verification attempts. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = VerifyEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "This verification link is invalid or has expired." },
      { status: 400 }
    );
  }

  try {
    const consumed = await consumeAuthToken({
      rawToken: parsed.data.token,
      type: "EMAIL_VERIFY",
    });

    if (!consumed) {
      return NextResponse.json(
        { error: "This verification link is invalid or has expired." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: consumed.userId },
      select: { id: true, verificationTier: true, erasedAt: true },
    });

    if (!user || user.erasedAt) {
      return NextResponse.json(
        { error: "This verification link is invalid or has expired." },
        { status: 400 }
      );
    }

    const nextTier =
      user.verificationTier === "UNVERIFIED" ? "EMAIL_VERIFIED" : user.verificationTier;

    if (user.verificationTier === "UNVERIFIED") {
      await prisma.user.update({
        where: { id: user.id },
        data: { verificationTier: "EMAIL_VERIFIED" },
      });
    }

    await writeAuditLog({
      actorId: user.id,
      action: "AUTH_EMAIL_VERIFIED",
      resourceType: "User",
      resourceId: user.id,
      ip,
    });

    return NextResponse.json({
      ok: true,
      verificationTier: nextTier,
      message: "Your email address is now verified.",
    });
  } catch {
    return NextResponse.json(
      { error: "Email verification is temporarily unavailable." },
      { status: 503 }
    );
  }
}