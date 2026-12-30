import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { sendVerificationEmail } from "@/lib/email/mailer";
import { writeAuditLog } from "@/lib/security/audit";
import { issueAuthToken } from "@/lib/security/auth-tokens";
import { assertSameOrigin, getClientIp, getUserAgent } from "@/lib/security/csrf";
import { hashPassword } from "@/lib/security/password";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSession, hashClientIp } from "@/lib/security/session";

const RegisterBodySchema = z.object({
  isAdultConfirmed: z.literal(true, {
    error: "You must confirm that you are 18 years or older to create a Nivas account.",
  }),
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(160),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .max(128)
    .regex(/[A-Z]/, "Include at least one uppercase letter")
    .regex(/[a-z]/, "Include at least one lowercase letter")
    .regex(/[0-9]/, "Include at least one number"),
  role: z.enum(["SEEKER", "OWNER"]).default("SEEKER"),
  acceptedPrivacyNotice: z.literal(true, {
    error: "Explicit India DPDP Privacy Notice consent is required",
  }),
  acceptedTerms: z.literal(true, {
    error: "Explicit Terms of Service acceptance is required",
  }),
});

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "auth_register",
    identifier: hashClientIp(ip),
    limit: 5,
    windowSec: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = RegisterBodySchema.safeParse(body);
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

  const { fullName, email, password, role } = parsed.data;

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Unable to create account with these details. Try signing in instead." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const ipHash = hashClientIp(ip);

    const user = await prisma.user.create({
      data: {
        fullName,
        email,
        passwordHash,
        role,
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

    let verificationEmailSent = false;
    try {
      const { rawToken } = await issueAuthToken({
        userId: user.id,
        type: "EMAIL_VERIFY",
        ttlMinutes: 24 * 60,
      });
      const emailResult = await sendVerificationEmail({
        to: user.email,
        fullName: user.fullName,
        rawToken,
      });
      verificationEmailSent = emailResult.sent;
    } catch {
      verificationEmailSent = false;
    }

    await writeAuditLog({
      actorId: user.id,
      action: "AUTH_REGISTER",
      resourceType: "User",
      resourceId: user.id,
      ip,
      metadata: { role: user.role, verificationEmailSent },
    });

    return NextResponse.json({ user, verificationEmailSent }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Registration is temporarily unavailable." },
      { status: 503 }
    );
  }
}