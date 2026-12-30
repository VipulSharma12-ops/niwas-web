import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { SITE_CONFIG } from "@/config/site";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedUser, hashClientIp } from "@/lib/security/session";

const DpdpRequestBodySchema = z.object({
  rightType: z.enum(["summary", "correction", "erasure", "nominee", "withdraw_consent"]),
  email: z.string().trim().toLowerCase().email("Valid email address is required").max(160),
  details: z.string().trim().min(10, "Add at least 10 characters of context").max(2000),
  website: z.string().max(120).optional().default(""),
});

const RIGHT_TYPE_MAP = {
  summary: "SUMMARY",
  correction: "CORRECTION",
  erasure: "ERASURE",
  nominee: "NOMINEE",
  withdraw_consent: "WITHDRAW_CONSENT",
} as const;

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "dpdp_request",
    identifier: hashClientIp(ip),
    limit: 5,
    windowSec: 900,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many DPDP requests from this connection. Please try later." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = DpdpRequestBodySchema.safeParse(body);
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

  // Silent honeypot rejection for automated bots
  if (parsed.data.website.trim().length > 0) {
    return NextResponse.json(
      { ok: true, referenceCode: "DPDP-QUEUED" },
      { status: 202 }
    );
  }

  const referenceCode = `DPDP-${randomBytes(4).toString("hex").toUpperCase()}`;

  try {
    const authUser = await getAuthenticatedUser().catch(() => null);
    const created = await prisma.dpdpRightsRequest.create({
      data: {
        referenceCode,
        userId: authUser?.id ?? null,
        email: parsed.data.email,
        rightType: RIGHT_TYPE_MAP[parsed.data.rightType],
        details: parsed.data.details,
        ipHash: hashClientIp(ip),
      },
      select: {
        id: true,
        referenceCode: true,
        status: true,
        createdAt: true,
      },
    });

    await writeAuditLog({
      actorId: authUser?.id ?? null,
      action: "DPDP_RIGHTS_REQUEST_CREATED",
      resourceType: "DpdpRightsRequest",
      resourceId: created.id,
      ip,
      metadata: {
        rightType: RIGHT_TYPE_MAP[parsed.data.rightType],
        referenceCode: created.referenceCode,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        referenceCode: created.referenceCode,
        status: created.status,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      {
        error: `Unable to record DPDP request right now. Please email ${SITE_CONFIG.grievanceOfficer.email}.`,
      },
      { status: 503 }
    );
  }
}