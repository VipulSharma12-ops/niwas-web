import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedUser, hashClientIp } from "@/lib/security/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "dpdp_export",
    identifier: hashClientIp(ip),
    limit: 6,
    windowSec: 300,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many export requests. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to export your account summary." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const profile = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        verificationTier: true,
        nomineeName: true,
        createdAt: true,
        consents: {
          orderBy: { createdAt: "desc" },
          take: 50,
          select: { purpose: true, version: true, granted: true, createdAt: true },
        },
        compatibilityProfile: {
          select: {
            sleepRhythm: true,
            cleanliness: true,
            smokingPolicy: true,
            dietaryPref: true,
            guestPolicy: true,
            workMode: true,
            petFriendly: true,
            budgetMinInr: true,
            budgetMaxInr: true,
            preferredCities: true,
            updatedAt: true,
          },
        },
        listings: {
          select: {
            id: true,
            title: true,
            city: true,
            neighbourhood: true,
            rentInr: true,
            brokerageInr: true,
            status: true,
            createdAt: true,
          },
        },
        dpdpRequests: {
          orderBy: { createdAt: "desc" },
          take: 25,
          select: {
            referenceCode: true,
            rightType: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });

    if (!profile) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    await writeAuditLog({
      actorId: user.id,
      action: "DPDP_DATA_EXPORTED",
      resourceType: "User",
      resourceId: user.id,
      ip,
    });

    return NextResponse.json(
      {
        exportedAt: new Date().toISOString(),
        framework: "India DPDP Act 2023 — Data Principal Summary",
        data: profile,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Export service is temporarily unavailable." },
      { status: 503 }
    );
  }
}