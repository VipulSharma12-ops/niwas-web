import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedUser, hashClientIp } from "@/lib/security/session";

const SendCiphertextSchema = z
  .object({
    ciphertext: z
      .string()
      .trim()
      .min(4)
      .max(8192)
      .regex(/^[A-Za-z0-9+/=]+$/, "Ciphertext must be Base64"),
    iv: z
      .string()
      .trim()
      .min(12)
      .max(32)
      .regex(/^[A-Za-z0-9+/=]+$/, "IV must be Base64"),
    authTag: z
      .string()
      .trim()
      .min(16)
      .max(48)
      .regex(/^[A-Za-z0-9+/=]+$/, "AuthTag must be Base64"),
    senderKeyFingerprint: z.string().trim().min(8).max(64),
  })
  .strict(); // Rejects any unexpected plaintext fields

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ threadId: string }> }
) {
  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { threadId } = await context.params;

  try {
    const thread = await prisma.encryptedThread.findUnique({
      where: { id: threadId },
      select: { id: true, participantAId: true, participantBId: true },
    });

    if (!thread || (thread.participantAId !== user.id && thread.participantBId !== user.id)) {
      return NextResponse.json({ error: "Thread not found." }, { status: 404 });
    }

    const messages = await prisma.encryptedMessage.findMany({
      where: { threadId: thread.id },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: {
        id: true,
        senderId: true,
        ciphertext: true,
        iv: true,
        authTag: true,
        senderKeyFingerprint: true,
        createdAt: true,
      },
    });

    return NextResponse.json(
      { messages },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Unable to load encrypted messages." }, { status: 503 });
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ threadId: string }> }
) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "chat_send_message",
    identifier: hashClientIp(ip),
    limit: 40,
    windowSec: 60,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Message rate limit reached. Slow down briefly." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: "Sign in to send encrypted messages." }, { status: 401 });
  }

  const { threadId } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = SendCiphertextSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Only valid AES-256-GCM ciphertext payloads are accepted." },
      { status: 400 }
    );
  }

  try {
    const thread = await prisma.encryptedThread.findUnique({
      where: { id: threadId },
      select: { id: true, participantAId: true, participantBId: true },
    });

    if (!thread || (thread.participantAId !== user.id && thread.participantBId !== user.id)) {
      return NextResponse.json({ error: "Thread not found." }, { status: 404 });
    }

    const message = await prisma.encryptedMessage.create({
      data: {
        threadId: thread.id,
        senderId: user.id,
        ciphertext: parsed.data.ciphertext,
        iv: parsed.data.iv,
        authTag: parsed.data.authTag,
        senderKeyFingerprint: parsed.data.senderKeyFingerprint,
      },
      select: {
        id: true,
        senderId: true,
        ciphertext: true,
        iv: true,
        authTag: true,
        senderKeyFingerprint: true,
        createdAt: true,
      },
    });

    await prisma.encryptedThread.update({
      where: { id: thread.id },
      data: { updatedAt: new Date() },
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to relay encrypted message." }, { status: 503 });
  }
}