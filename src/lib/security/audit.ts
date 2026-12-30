import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { hashClientIp } from "@/lib/security/session";

const BLOCKED_META_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "secret",
  "authorization",
  "cookie",
  "apikey",
]);

function sanitizeMetadata(
  input?: Record<string, string | number | boolean | null>
): Prisma.InputJsonObject | undefined {
  if (!input) return undefined;
  const clean: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(input)) {
    if (BLOCKED_META_KEYS.has(key.toLowerCase())) {
      clean[key] = "[REDACTED]";
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

export async function writeAuditLog(params: {
  actorId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  ip: string;
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId ?? null,
        ipHash: hashClientIp(params.ip),
        metadata: sanitizeMetadata(params.metadata),
      },
    });
  } catch {
    // Audit write failures must not leak internal DB state to callers.
  }
}