import { NextResponse } from "next/server";
import { z } from "zod";
import type { SanctuaryItem, SanctuaryRoomType } from "@/lib/data/sanctuaries";
import { prisma } from "@/lib/db/prisma";
import { scoreSanctuaryMatches } from "@/lib/matching/compatibility";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedUser, hashClientIp } from "@/lib/security/session";

const CompatibilityBodySchema = z
  .object({
    sleepRhythm: z.enum(["early", "balanced", "night_owl"]),
    cleanliness: z.number().int().min(1).max(5),
    smokingPolicy: z.enum(["non_smoking", "balcony_only", "flexible"]),
    dietaryPref: z.enum(["vegetarian", "eggetarian", "flexible"]),
    guestPolicy: z.enum(["quiet", "occasional", "social"]),
    workMode: z.enum(["wfh", "hybrid", "office_or_campus"]),
    petFriendly: z.boolean(),
    budgetMinInr: z.number().int().min(3000).max(500000),
    budgetMaxInr: z.number().int().min(5000).max(500000),
    preferredCities: z.array(z.string().trim().min(2).max(60)).max(6).default([]),
  })
  .refine((data) => data.budgetMaxInr >= data.budgetMinInr, {
    message: "Maximum budget must be greater than or equal to minimum budget",
    path: ["budgetMaxInr"],
  });

function pickEnum<T extends string>(
  value: string | undefined,
  allowed: readonly T[],
  fallback: T
): T {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

async function loadLiveSanctuaryCatalog(): Promise<SanctuaryItem[]> {
  const dbListings = await prisma.listing.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      ownerId: true,
      slug: true,
      title: true,
      description: true,
      city: true,
      neighbourhood: true,
      roomType: true,
      rentInr: true,
      depositInr: true,
      availableFrom: true,
      lifestyleTags: true,
      photoUrls: true,
    },
  });

  const ownerIds = [...new Set(dbListings.map((item) => item.ownerId))];
  const profiles = ownerIds.length
    ? await prisma.compatibilityProfile.findMany({
        where: { userId: { in: ownerIds } },
      })
    : [];
  const profileByUserId = new Map(profiles.map((p) => [p.userId, p]));

  return dbListings.map((item) => {
    const host = profileByUserId.get(item.ownerId);
    return {
      id: item.id,
      slug: item.slug,
      title: item.title,
      description: item.description,
      city: item.city,
      neighbourhood: item.neighbourhood,
      roomType: item.roomType as SanctuaryRoomType,
      rentInr: item.rentInr,
      depositInr: item.depositInr,
      brokerageInr: 0,
      availableFrom: item.availableFrom.toISOString().slice(0, 10),
      lifestyleTags: item.lifestyleTags,
      photoUrls: item.photoUrls,
      trustBadges: ["Verified Listing", "0% Brokerage", "E2EE Chat Ready"],
      hostProfile: {
        sleepRhythm: pickEnum(
          host?.sleepRhythm,
          ["early", "balanced", "night_owl"] as const,
          "balanced"
        ),
        cleanliness: host?.cleanliness ?? 3,
        smokingPolicy: pickEnum(
          host?.smokingPolicy,
          ["non_smoking", "balcony_only", "flexible"] as const,
          "non_smoking"
        ),
        dietaryPref: pickEnum(
          host?.dietaryPref,
          ["vegetarian", "eggetarian", "flexible"] as const,
          "flexible"
        ),
        guestPolicy: pickEnum(
          host?.guestPolicy,
          ["quiet", "occasional", "social"] as const,
          "occasional"
        ),
        workMode: pickEnum(
          host?.workMode,
          ["wfh", "hybrid", "office_or_campus"] as const,
          "hybrid"
        ),
        petFriendly: host?.petFriendly ?? false,
      },
    };
  });
}

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { error: "Database connection is not configured." },
      { status: 503 }
    );
  }

  try {
    const [catalog, user] = await Promise.all([
      loadLiveSanctuaryCatalog(),
      getAuthenticatedUser().catch(() => null),
    ]);

    let profile = null;
    if (user) {
      const saved = await prisma.compatibilityProfile.findUnique({
        where: { userId: user.id },
      });
      if (saved) {
        profile = {
          sleepRhythm: pickEnum(
            saved.sleepRhythm,
            ["early", "balanced", "night_owl"] as const,
            "early"
          ),
          cleanliness: saved.cleanliness,
          smokingPolicy: pickEnum(
            saved.smokingPolicy,
            ["non_smoking", "balcony_only", "flexible"] as const,
            "non_smoking"
          ),
          dietaryPref: pickEnum(
            saved.dietaryPref,
            ["vegetarian", "eggetarian", "flexible"] as const,
            "vegetarian"
          ),
          guestPolicy: pickEnum(
            saved.guestPolicy,
            ["quiet", "occasional", "social"] as const,
            "quiet"
          ),
          workMode: pickEnum(
            saved.workMode,
            ["wfh", "hybrid", "office_or_campus"] as const,
            "wfh"
          ),
          petFriendly: saved.petFriendly,
          budgetMinInr: saved.budgetMinInr,
          budgetMaxInr: saved.budgetMaxInr,
          preferredCities: saved.preferredCities,
        };
      }
    }

    return NextResponse.json({
      ok: true,
      signedIn: Boolean(user),
      profile,
      catalog,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load live sanctuaries for matching right now." },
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
    namespace: "compatibility_score",
    identifier: hashClientIp(ip),
    limit: 30,
    windowSec: 300,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many compatibility calculations. Pause briefly and try again." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { error: "Database connection is not configured." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = CompatibilityBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid compatibility parameters.",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  let dbCatalog: SanctuaryItem[] = [];
  try {
    dbCatalog = await loadLiveSanctuaryCatalog();
  } catch {
    return NextResponse.json(
      { error: "Unable to load live listings for matching right now." },
      { status: 503 }
    );
  }

  const matches = scoreSanctuaryMatches(parsed.data, dbCatalog);
  let persisted = false;

  try {
    const user = await getAuthenticatedUser();
    if (user) {
      await prisma.compatibilityProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          ...parsed.data,
        },
        update: {
          ...parsed.data,
        },
      });
      persisted = true;

      await writeAuditLog({
        actorId: user.id,
        action: "COMPATIBILITY_PROFILE_SAVED",
        resourceType: "CompatibilityProfile",
        resourceId: user.id,
        ip,
      });
    }
  } catch {
    // Scoring still succeeds even if user is not signed in.
  }

  return NextResponse.json({
    ok: true,
    persisted,
    matches,
  });
}