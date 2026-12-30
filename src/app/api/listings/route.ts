import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getCachedJson,
  invalidatePublishedListingsCache,
  PUBLISHED_LISTINGS_CACHE_KEY,
  setCachedJson,
} from "@/lib/cache/redis-cache";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedUser, hashClientIp } from "@/lib/security/session";

const BLOB_URL_REGEX =
  /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/listings\/[a-zA-Z0-9/_-]+\.(jpg|jpeg|png|webp)$/;

const PhotoUrlsSchema = z
  .array(
    z
      .string()
      .trim()
      .max(500)
      .regex(BLOB_URL_REGEX, "Photos must be uploaded through Nivas cloud storage")
  )
  .max(6, "You can attach up to 6 photos per listing")
  .default([]);

const CreateListingSchema = z.object({
  title: z.string().trim().min(8, "Title must be at least 8 characters").max(120),
  description: z.string().trim().min(30, "Add at least 30 characters of details").max(2000),
  city: z.string().trim().min(2).max(60),
  neighbourhood: z.string().trim().min(2).max(100),
  roomType: z.enum(["PRIVATE_ROOM", "SHARED_ROOM", "ENTIRE_FLAT", "STUDIO"]),
  rentInr: z.number().int().min(3000).max(500000),
  depositInr: z.number().int().min(0).max(2000000),
  brokerageInr: z.literal(0, {
    error: "Nivas enforces strict 0% brokerage on all listings",
  }),
  availableFrom: z.string().trim().min(8).max(40),
  lifestyleTags: z.array(z.string().trim().min(2).max(32)).max(8).default([]),
  photoUrls: PhotoUrlsSchema,
});

interface PublicListingPayload {
  id: string;
  slug: string;
  title: string;
  description: string;
  city: string;
  neighbourhood: string;
  roomType: "PRIVATE_ROOM" | "SHARED_ROOM" | "ENTIRE_FLAT" | "STUDIO";
  rentInr: number;
  depositInr: number;
  brokerageInr: number;
  availableFrom: string;
  lifestyleTags: string[];
  photoUrls: string[];
  trustBadges: string[];
}

function toSlug(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${base || "sanctuary"}-${randomBytes(3).toString("hex")}`;
}

function filterPublicListings(
  items: PublicListingPayload[],
  filters: {
    city: string;
    roomType: string;
    query: string;
    maxRent: number | null;
  }
): PublicListingPayload[] {
  const { city, roomType, query, maxRent } = filters;

  return items
    .filter((item) => {
      if (city && city.toLowerCase() !== "all" && item.city.toLowerCase() !== city.toLowerCase()) {
        return false;
      }
      if (
        (roomType === "PRIVATE_ROOM" ||
          roomType === "SHARED_ROOM" ||
          roomType === "ENTIRE_FLAT" ||
          roomType === "STUDIO") &&
        item.roomType !== roomType
      ) {
        return false;
      }
      if (maxRent && Number.isFinite(maxRent) && maxRent > 0 && item.rentInr > maxRent) {
        return false;
      }
      if (query) {
        const matches =
          item.title.toLowerCase().includes(query) ||
          item.neighbourhood.toLowerCase().includes(query) ||
          item.city.toLowerCase().includes(query);
        if (!matches) return false;
      }
      return true;
    })
    .slice(0, 40);
}

export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { error: "Database connection is not configured." },
      { status: 503 }
    );
  }

  const url = new URL(request.url);
  const mine = url.searchParams.get("mine") === "1";

  // Owner's own listings management feed (never cached in public Redis)
  if (mine) {
    const sessionUser = await getAuthenticatedUser().catch(() => null);
    if (!sessionUser) {
      return NextResponse.json({ error: "Sign in to manage your listings." }, { status: 401 });
    }

    try {
      const dbUser = await prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: { id: true, role: true, verificationTier: true },
      });

      if (!dbUser || (dbUser.role !== "OWNER" && dbUser.role !== "ADMIN")) {
        return NextResponse.json(
          { error: "Only property owner accounts can manage listings.", role: dbUser?.role ?? "SEEKER" },
          { status: 403 }
        );
      }

      const myListings = await prisma.listing.findMany({
        where: {
          ownerId: dbUser.id,
          status: { not: "ARCHIVED" },
        },
        orderBy: { updatedAt: "desc" },
        take: 40,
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
          createdAt: true,
          updatedAt: true,
        },
      });

      return NextResponse.json({
        verificationTier: dbUser.verificationTier,
        listings: myListings.map((item) => ({
          ...item,
          availableFrom: item.availableFrom.toISOString().slice(0, 10),
        })),
      });
    } catch {
      return NextResponse.json(
        { error: "Unable to load your listings right now." },
        { status: 503 }
      );
    }
  }

  // Public published sanctuaries feed (Redis-backed read-through cache)
  const city = (url.searchParams.get("city")?.trim() || "").slice(0, 60);
  const roomTypeRaw = url.searchParams.get("roomType")?.trim() || "";
  const query = (url.searchParams.get("q")?.trim().toLowerCase() || "").slice(0, 100);
  const maxRentRaw = url.searchParams.get("maxRent")?.trim() || "";

  const ALLOWED_ROOM_TYPES = ["PRIVATE_ROOM", "SHARED_ROOM", "ENTIRE_FLAT", "STUDIO"];
  if (
    roomTypeRaw &&
    roomTypeRaw.toUpperCase() !== "ALL" &&
    !ALLOWED_ROOM_TYPES.includes(roomTypeRaw)
  ) {
    return NextResponse.json({ error: "Invalid roomType filter." }, { status: 400 });
  }
  const roomType = roomTypeRaw.toUpperCase() === "ALL" ? "" : roomTypeRaw;

  let maxRent: number | null = null;
  if (maxRentRaw !== "") {
    const parsedRent = Number(maxRentRaw);
    if (!Number.isFinite(parsedRent) || parsedRent <= 0 || parsedRent > 10_000_000) {
      return NextResponse.json(
        { error: "maxRent must be a positive number." },
        { status: 400 }
      );
    }
    maxRent = parsedRent;
  }

  try {
    const cached = await getCachedJson<PublicListingPayload[]>(PUBLISHED_LISTINGS_CACHE_KEY);
    if (Array.isArray(cached)) {
      return NextResponse.json({
        listings: filterPublicListings(cached, { city, roomType, query, maxRent }),
      });
    }

    const dbListings = await prisma.listing.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { createdAt: "desc" },
      take: 100,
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
      },
    });

    const normalized: PublicListingPayload[] = dbListings.map((item) => ({
      ...item,
      availableFrom: item.availableFrom.toISOString().slice(0, 10),
      trustBadges: ["Verified Listing", "0% Brokerage", "E2EE Chat Ready"],
    }));

    await setCachedJson(PUBLISHED_LISTINGS_CACHE_KEY, normalized, 120);

    return NextResponse.json({
      listings: filterPublicListings(normalized, { city, roomType, query, maxRent }),
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load listings right now." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "listings_create",
    identifier: hashClientIp(ip),
    limit: 6,
    windowSec: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Listing rate limit reached. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: "Sign in to submit a verified listing." }, { status: 401 });
  }

  if (user.role !== "OWNER" && user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Only verified property owner accounts can publish listings." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CreateListingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Listing validation failed.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  const availableDate = new Date(parsed.data.availableFrom);
  if (Number.isNaN(availableDate.getTime())) {
    return NextResponse.json({ error: "Provide a valid availability date." }, { status: 400 });
  }

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { verificationTier: true },
    });

    const isVerifiedOwner = dbUser && dbUser.verificationTier !== "UNVERIFIED";
    const initialStatus = isVerifiedOwner ? "PUBLISHED" : "PENDING_VERIFICATION";

    const created = await prisma.listing.create({
      data: {
        ownerId: user.id,
        slug: toSlug(parsed.data.title),
        title: parsed.data.title,
        description: parsed.data.description,
        city: parsed.data.city,
        neighbourhood: parsed.data.neighbourhood,
        roomType: parsed.data.roomType,
        rentInr: parsed.data.rentInr,
        depositInr: parsed.data.depositInr,
        brokerageInr: 0,
        availableFrom: availableDate,
        lifestyleTags: parsed.data.lifestyleTags,
        photoUrls: parsed.data.photoUrls,
        status: initialStatus,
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
        createdAt: true,
      },
    });

    if (initialStatus === "PUBLISHED") {
      await invalidatePublishedListingsCache();
    }

    await writeAuditLog({
      actorId: user.id,
      action: initialStatus === "PUBLISHED" ? "LISTING_PUBLISHED" : "LISTING_SUBMITTED",
      resourceType: "Listing",
      resourceId: created.id,
      ip,
      metadata: {
        city: parsed.data.city,
        rentInr: parsed.data.rentInr,
        photoCount: parsed.data.photoUrls.length,
        status: initialStatus,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        listing: {
          ...created,
          availableFrom: created.availableFrom.toISOString().slice(0, 10),
        },
        message:
          initialStatus === "PUBLISHED"
            ? "Your listing is now live on Nivas Sanctuaries at 0% brokerage."
            : "Listing saved as pending. Verify your email address to publish it live.",
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to save listing right now. Verify DATABASE_URL is connected." },
      { status: 503 }
    );
  }
}