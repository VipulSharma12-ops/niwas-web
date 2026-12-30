import { randomBytes } from "node:crypto";
import { del, put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedUser, hashClientIp } from "@/lib/security/session";

const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB (safe under Vercel 4.5 MB limit)

const OWNER_BLOB_URL_REGEX =
  /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/listings\/([a-zA-Z0-9_-]+)\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;

const DeletePhotoSchema = z.object({
  url: z
    .string()
    .trim()
    .max(500)
    .regex(OWNER_BLOB_URL_REGEX, "Invalid Nivas photo URL."),
});

function detectImageFormat(bytes: Uint8Array): { ext: string; mime: string } | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { ext: "png", mime: "image/png" };
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: "webp", mime: "image/webp" };
  }

  return null;
}

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "listings_photo_upload",
    identifier: hashClientIp(ip),
    limit: 18,
    windowSec: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Upload rate limit reached. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: "Sign in to upload property photos." }, { status: 401 });
  }

  if (user.role !== "OWNER" && user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Only verified property owner accounts can upload listing photos." },
      { status: 403 }
    );
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: "Cloud photo storage is not connected yet. Add Vercel Blob storage to this project." },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart upload request." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Select an image file to upload." }, { status: 400 });
  }

  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "Each photo must be under 4 MB." },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const detected = detectImageFormat(bytes);

  if (!detected) {
    return NextResponse.json(
      { error: "Only JPG, PNG, and WebP photos are supported." },
      { status: 400 }
    );
  }

  try {
    const pathname = `listings/${user.id}/${randomBytes(12).toString("hex")}.${detected.ext}`;
    const blob = await put(pathname, arrayBuffer, {
      access: "public",
      contentType: detected.mime,
      addRandomSuffix: false,
    });

    await writeAuditLog({
      actorId: user.id,
      action: "LISTING_PHOTO_UPLOADED",
      resourceType: "ListingPhoto",
      ip,
      metadata: { sizeBytes: file.size, mime: detected.mime },
    });

    return NextResponse.json({ ok: true, url: blob.url }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to upload photo to cloud storage. Please try again." },
      { status: 503 }
    );
  }
}

export async function DELETE(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "listings_photo_delete",
    identifier: hashClientIp(ip),
    limit: 30,
    windowSec: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many photo removal requests. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: "Sign in to manage property photos." }, { status: 401 });
  }

  if (user.role !== "OWNER" && user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Only verified property owner accounts can remove listing photos." },
      { status: 403 }
    );
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Cloud photo storage is not connected." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = DeletePhotoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid photo URL." },
      { status: 400 }
    );
  }

  const url = parsed.data.url;
  const match = OWNER_BLOB_URL_REGEX.exec(url);
  const blobOwnerId = match?.[1];

  if (!blobOwnerId || (blobOwnerId !== user.id && user.role !== "ADMIN")) {
    return NextResponse.json(
      { error: "You can only remove your own uploaded photos." },
      { status: 403 }
    );
  }

  try {
    // Safety guard: never delete a photo that is currently attached to an active/saved listing
    const attachedListing = await prisma.listing.findFirst({
      where: {
        photoUrls: { has: url },
        status: { not: "ARCHIVED" },
      },
      select: { id: true },
    });

    if (attachedListing) {
      return NextResponse.json({ ok: true, deleted: false }, { status: 200 });
    }

    await del(url);
    await writeAuditLog({
      actorId: user.id,
      action: "LISTING_PHOTO_REMOVED",
      resourceType: "ListingPhoto",
      ip,
    });

    return NextResponse.json({ ok: true, deleted: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to remove photo right now." },
      { status: 503 }
    );
  }
}