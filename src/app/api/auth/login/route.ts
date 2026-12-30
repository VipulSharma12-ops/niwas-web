import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp, getUserAgent } from "@/lib/security/csrf";
import { verifyPassword } from "@/lib/security/password";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSession, hashClientIp } from "@/lib/security/session";

const LoginBodySchema = z.object({
  email: z.string().trim().toLowerCase().email().max(160),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "auth_login",
    identifier: hashClientIp(ip),
    limit: 8,
    windowSec: 300,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = LoginBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  const { email, password } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        role: true,
        verificationTier: true,
        erasedAt: true,
        createdAt: true,
      },
    });

    if (!user || user.erasedAt || !user.passwordHash) {
      await writeAuditLog({
        actorId: user?.id,
        action: "AUTH_LOGIN_FAILED",
        resourceType: "Session",
        ip,
        metadata: {
          reason: !user || user.erasedAt ? "unknown_or_erased" : "oauth_only_account",
        },
      });
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      await writeAuditLog({
        actorId: user.id,
        action: "AUTH_LOGIN_FAILED",
        resourceType: "Session",
        ip,
        metadata: { reason: "bad_password" },
      });
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await createSession({
      userId: user.id,
      ip,
      userAgent: getUserAgent(request),
    });

    await writeAuditLog({
      actorId: user.id,
      action: "AUTH_LOGIN_SUCCESS",
      resourceType: "Session",
      resourceId: user.id,
      ip,
    });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          verificationTier: user.verificationTier,
          createdAt: user.createdAt,
        },
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ error: "Sign-in is temporarily unavailable." }, { status: 503 });
  }
}