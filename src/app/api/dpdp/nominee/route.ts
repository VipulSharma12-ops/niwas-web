import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedUser, hashClientIp } from "@/lib/security/session";

const NomineeSchema = z.object({
  nomineeName: z.string().trim().min(2, "Enter the nominee's full name").max(80),
  nomineeContact: z.string().trim().min(5, "Enter a valid nominee email or phone").max(160),
});

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);
  const rate = await checkRateLimit({
    namespace: "dpdp_nominee",
    identifier: hashClientIp(ip),
    limit: 6,
    windowSec: 600,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many nominee updates. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  const user = await getAuthenticatedUser().catch(() => null);
  if (!user) {
    return NextResponse.json({ error: "Sign in to appoint a nominee." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = NomineeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid nominee details." },
      { status: 400 }
    );
  }

  try {
    const contactHash = hashClientIp(parsed.data.nomineeContact);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        nomineeName: parsed.data.nomineeName,
        nomineeContactHash: contactHash,
      },
    });

    await writeAuditLog({
      actorId: user.id,
      action: "DPDP_NOMINEE_UPDATED",
      resourceType: "User",
      resourceId: user.id,
      ip,
    });

    return NextResponse.json(
      { ok: true, nomineeName: parsed.data.nomineeName },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not save nominee right now." },
      { status: 503 }
    );
  }
}