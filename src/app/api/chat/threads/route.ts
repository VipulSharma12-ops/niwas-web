import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedUser, hashClientIp } from "@/lib/security/session";

const CreateThreadSchema = z
  .object({
    peerUserId: z.string().trim().min(8).max(64).optional(),
    listingId: z.string().trim().min(8).max(64).optional(),
  })
  .refine((data) => Boolean(data.peerUserId || data.listingId), {
    message: "Either peerUserId or listingId is required.",
  });

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const threads = await prisma.encryptedThread.findMany({
      where: {
        OR: [{ participantAId: user.id }, { participantBId: user.id }],
      },
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: {
        id: true,
        listingId: true,
        updatedAt: true,
        listing: {
          select: {
            id: true,
            title: true,
            city: true,
            neighbourhood: true,
            rentInr: true,
          },
        },
        participantA: {
          select: { id: true, fullName: true, role: true, e2eePublicKey: true },
        },
        participantB: {
          select: { id: true, fullName: true, role: true, e2eePublicKey: true },
        },
      },
    });

    return NextResponse.json(
      { currentUserId: user.id, threads },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Chat directory unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "chat_thread_create",
    identifier: hashClientIp(ip),
    limit: 15,
    windowSec: 300,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many new chat threads created. Please wait briefly." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: "Sign in to start an encrypted thread." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CreateThreadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid thread request." }, { status: 400 });
  }

  try {
    let resolvedPeerId = parsed.data.peerUserId;
    let resolvedListingId = parsed.data.listingId ?? null;

    if (!resolvedPeerId && resolvedListingId) {
      const listing = await prisma.listing.findUnique({
        where: { id: resolvedListingId },
        select: { id: true, ownerId: true, status: true },
      });

      if (!listing) {
        return NextResponse.json({ error: "Listing not found." }, { status: 404 });
      }
      resolvedPeerId = listing.ownerId;
      resolvedListingId = listing.id;
    }

    if (!resolvedPeerId) {
      return NextResponse.json({ error: "Recipient could not be resolved." }, { status: 400 });
    }

    if (resolvedPeerId === user.id) {
      return NextResponse.json(
        { error: "This is your own listing — you cannot open a chat thread with yourself." },
        { status: 400 }
      );
    }

    const peer = await prisma.user.findUnique({
      where: { id: resolvedPeerId },
      select: { id: true, erasedAt: true },
    });

    if (!peer || peer.erasedAt) {
      return NextResponse.json({ error: "Recipient account unavailable." }, { status: 404 });
    }

    const [participantAId, participantBId] =
      user.id < resolvedPeerId ? [user.id, resolvedPeerId] : [resolvedPeerId, user.id];

    const existing = await prisma.encryptedThread.findFirst({
      where: {
        listingId: resolvedListingId,
        participantAId,
        participantBId,
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json({ thread: existing, created: false }, { status: 200 });
    }

    const created = await prisma.encryptedThread.create({
      data: {
        listingId: resolvedListingId,
        participantAId,
        participantBId,
      },
      select: { id: true, createdAt: true },
    });

    await writeAuditLog({
      actorId: user.id,
      action: "E2EE_THREAD_CREATED",
      resourceType: "EncryptedThread",
      resourceId: created.id,
      ip,
    });

    return NextResponse.json({ thread: created, created: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to create thread." }, { status: 503 });
  }
}