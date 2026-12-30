import { randomBytes } from "node:crypto";
import { del } from "@vercel/blob";
import { NextResponse } from "next/server";
import { z } from "zod";
import { SITE_CONFIG } from "@/config/site";
import { invalidatePublishedListingsCache } from "@/lib/cache/redis-cache";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  getAuthenticatedUser,
  hashClientIp,
  revokeCurrentSession,
} from "@/lib/security/session";

const EraseSchema = z.object({
  confirmPhrase: z.literal("ERASE MY DATA", {
    error: 'Type "ERASE MY DATA" exactly to confirm permanent erasure.',
  }),
});

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "dpdp_erase",
    identifier: hashClientIp(ip),
    limit: 3,
    windowSec: 900,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many erasure attempts. Contact ${SITE_CONFIG.grievanceOfficer.email} for help.`,
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to erase your account." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = EraseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message || "Confirmation phrase mismatch.",
      },
      { status: 400 }
    );
  }

  const erasedToken = randomBytes(8).toString("hex");
  const now = new Date();

  try {
    const userListings = await prisma.listing.findMany({
      where: { ownerId: user.id },
      select: { photoUrls: true },
    });
    const photoUrlsToDelete = userListings.flatMap((l) => l.photoUrls);

    await prisma.$transaction([
      prisma.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
      prisma.compatibilityProfile.deleteMany({
        where: { userId: user.id },
      }),
      prisma.listing.updateMany({
        where: { ownerId: user.id },
        data: { status: "ARCHIVED", photoUrls: [] },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: {
          email: `erased-${erasedToken}@deleted.nivas.local`,
          fullName: "Erased User",
          passwordHash: null,
          googleId: null,
          kycAttestationHash: null,
          e2eePublicKey: null,
          nomineeName: null,
          nomineeContactHash: null,
          erasedAt: now,
        },
      }),
    ]);

    if (photoUrlsToDelete.length > 0 && process.env.BLOB_READ_WRITE_TOKEN) {
      await del(photoUrlsToDelete).catch(() => undefined);
    }

    if (userListings.length > 0) {
      await invalidatePublishedListingsCache().catch(() => undefined);
    }

    await revokeCurrentSession();
    await writeAuditLog({
      actorId: user.id,
      action: "DPDP_ACCOUNT_ERASED",
      resourceType: "User",
      resourceId: user.id,
      ip,
      metadata: {
        archivedListings: userListings.length,
        deletedPhotos: photoUrlsToDelete.length,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        erasedAt: now.toISOString(),
        message: "Your personal data has been erased and all sessions signed out.",
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        error: `Unable to complete erasure right now. Email ${SITE_CONFIG.grievanceOfficer.email}.`,
      },
      { status: 503 }
    );
  }
}