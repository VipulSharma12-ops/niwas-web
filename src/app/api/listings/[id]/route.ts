import { del } from "@vercel/blob";
import { NextResponse } from "next/server";
import { z } from "zod";
import { invalidatePublishedListingsCache } from "@/lib/cache/redis-cache";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedUser, hashClientIp } from "@/lib/security/session";

const BLOB_URL_REGEX =
  /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/listings\/[a-zA-Z0-9/_-]+\.(jpg|jpeg|png|webp)$/;

const UpdateListingSchema = z.object({
  title: z.string().trim().min(8, "Title must be at least 8 characters").max(120).optional(),
  description: z
    .string()
    .trim()
    .min(30, "Add at least 30 characters of details")
    .max(2000)
    .optional(),
  city: z.string().trim().min(2).max(60).optional(),
  neighbourhood: z.string().trim().min(2).max(100).optional(),
  roomType: z.enum(["PRIVATE_ROOM", "SHARED_ROOM", "ENTIRE_FLAT", "STUDIO"]).optional(),
  rentInr: z.number().int().min(3000).max(500000).optional(),
  depositInr: z.number().int().min(0).max(2000000).optional(),
  availableFrom: z.string().trim().min(8).max(40).optional(),
  lifestyleTags: z.array(z.string().trim().min(2).max(32)).max(8).optional(),
  photoUrls: z
    .array(
      z
        .string()
        .trim()
        .max(500)
        .regex(BLOB_URL_REGEX, "Photos must be uploaded through Nivas cloud storage")
    )
    .max(6, "You can attach up to 6 photos per listing")
    .optional(),
  status: z.enum(["PUBLISHED", "PAUSED"]).optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "listings_update",
    identifier: hashClientIp(ip),
    limit: 20,
    windowSec: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many listing edits. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: "Sign in to edit your listing." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id || id.length > 64) {
    return NextResponse.json({ error: "Invalid listing identifier." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = UpdateListingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Listing update validation failed.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  let availableDate: Date | undefined;
  if (parsed.data.availableFrom !== undefined) {
    const d = new Date(parsed.data.availableFrom);
    if (Number.isNaN(d.getTime())) {
      return NextResponse.json({ error: "Provide a valid availability date." }, { status: 400 });
    }
    availableDate = d;
  }

  try {
    const existing = await prisma.listing.findUnique({
      where: { id },
      select: { id: true, ownerId: true, status: true, photoUrls: true },
    });

    if (!existing || existing.status === "ARCHIVED") {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }

    if (existing.ownerId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "You can only modify your own listings." },
        { status: 403 }
      );
    }

    if (parsed.data.status === "PUBLISHED") {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { verificationTier: true },
      });
      if (!dbUser || dbUser.verificationTier === "UNVERIFIED") {
        return NextResponse.json(
          { error: "Verify your email address first before publishing a listing live." },
          { status: 403 }
        );
      }
    }

    const updated = await prisma.listing.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description } : {}),
        ...(parsed.data.city !== undefined ? { city: parsed.data.city } : {}),
        ...(parsed.data.neighbourhood !== undefined
          ? { neighbourhood: parsed.data.neighbourhood }
          : {}),
        ...(parsed.data.roomType !== undefined ? { roomType: parsed.data.roomType } : {}),
        ...(parsed.data.rentInr !== undefined ? { rentInr: parsed.data.rentInr } : {}),
        ...(parsed.data.depositInr !== undefined ? { depositInr: parsed.data.depositInr } : {}),
        ...(availableDate !== undefined ? { availableFrom: availableDate } : {}),
        ...(parsed.data.lifestyleTags !== undefined
          ? { lifestyleTags: parsed.data.lifestyleTags }
          : {}),
        ...(parsed.data.photoUrls !== undefined ? { photoUrls: parsed.data.photoUrls } : {}),
        ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
      },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        city: true,
        neighbourhood: true,
        roomType: true,
        rentInr: true,
        depositInr: true,
        brokerageInr: true,
        availableFrom: true,
        lifestyleTags: true,
        photoUrls: true,
        status: true,
        updatedAt: true,
      },
    });

    if (existing.status === "PUBLISHED" || updated.status === "PUBLISHED") {
      await invalidatePublishedListingsCache();
    }

    // Clean up any removed cloud photos in background
    if (parsed.data.photoUrls !== undefined && process.env.BLOB_READ_WRITE_TOKEN) {
      const removed = existing.photoUrls.filter(
        (oldUrl) => !parsed.data.photoUrls?.includes(oldUrl)
      );
      if (removed.length > 0) {
        await del(removed).catch(() => undefined);
      }
    }

    await writeAuditLog({
      actorId: user.id,
      action: "LISTING_UPDATED",
      resourceType: "Listing",
      resourceId: updated.id,
      ip,
      metadata: { status: updated.status },
    });

    return NextResponse.json({
      ok: true,
      listing: {
        ...updated,
        availableFrom: updated.availableFrom.toISOString().slice(0, 10),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to update listing right now." },
      { status: 503 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "listings_delete",
    identifier: hashClientIp(ip),
    limit: 12,
    windowSec: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many delete requests. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: "Sign in to delete your listing." }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id || id.length > 64) {
    return NextResponse.json({ error: "Invalid listing identifier." }, { status: 400 });
  }

  try {
    const existing = await prisma.listing.findUnique({
      where: { id },
      select: { id: true, ownerId: true, status: true, photoUrls: true },
    });

    if (!existing || existing.status === "ARCHIVED") {
      return NextResponse.json({ error: "Listing not found." }, { status: 404 });
    }

    if (existing.ownerId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "You can only delete your own listings." },
        { status: 403 }
      );
    }

    await prisma.listing.update({
      where: { id: existing.id },
      data: {
        status: "ARCHIVED",
        photoUrls: [],
      },
    });

    if (existing.status === "PUBLISHED") {
      await invalidatePublishedListingsCache();
    }

    if (existing.photoUrls.length > 0 && process.env.BLOB_READ_WRITE_TOKEN) {
      await del(existing.photoUrls).catch(() => undefined);
    }

    await writeAuditLog({
      actorId: user.id,
      action: "LISTING_ARCHIVED",
      resourceType: "Listing",
      resourceId: existing.id,
      ip,
    });

    return NextResponse.json({ ok: true, id: existing.id });
  } catch {
    return NextResponse.json(
      { error: "Unable to delete listing right now." },
      { status: 503 }
    );
  }
}