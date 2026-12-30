import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/security/audit";
import { assertSameOrigin, getClientIp } from "@/lib/security/csrf";
import { revokeCurrentSession } from "@/lib/security/session";

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ error: originCheck.reason }, { status: 403 });
  }

  const ip = getClientIp(request);

  try {
    const actorId = await revokeCurrentSession();
    await writeAuditLog({
      actorId,
      action: "AUTH_LOGOUT",
      resourceType: "Session",
      ip,
    });
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Unable to complete sign-out." }, { status: 503 });
  }
}