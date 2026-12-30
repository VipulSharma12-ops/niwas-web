import "server-only";

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

export function getUserAgent(request: Request): string {
  return request.headers.get("user-agent")?.trim() || "unknown";
}

export function assertSameOrigin(request: Request): { ok: true } | { ok: false; reason: string } {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return { ok: true };
  }

  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return { ok: false, reason: "Cross-site state-changing request rejected." };
  }

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return { ok: false, reason: "Origin header does not match host." };
      }
    } catch {
      return { ok: false, reason: "Malformed Origin header." };
    }
  }

  return { ok: true };
}