import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedUser, hashClientIp } from "@/lib/security/session";

const RegisterPublicKeySchema = z.object({
  publicKeyB64: z
    .string()
    .trim()
    .min(64, "Invalid SPKI public key")
    .max(512, "Public key exceeds expected SPKI length")
    .regex(/^[A-Za-z0-9+/=]+$/, "Public key must be valid Base64"),
});

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "chat_key_register",
    identifier: hashClientIp(ip),
    limit: 12,
    windowSec: 300,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many key updates. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: "Sign in to register your E2EE public key." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = RegisterPublicKeySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid public key format." }, { status: 400 });
  }

  try {
    await prisma.user.update({
      where: { id: user.id },
      data: { e2eePublicKey: parsed.data.publicKeyB64 },
    });

    await writeAuditLog({
      actorId: user.id,
      action: "E2EE_PUBLIC_KEY_REGISTERED",
      resourceType: "User",
      resourceId: user.id,
      ip,
    });

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to save public key right now." },
      { status: 503 }
    );
  }
}