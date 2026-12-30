import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/security/session";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { authenticated: true, user },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { authenticated: false, error: "Session verification unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}