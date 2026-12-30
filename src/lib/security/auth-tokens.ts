import { createHash, randomBytes } from "node:crypto";
import type { AuthTokenType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export function hashAuthToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export async function issueAuthToken(params: {
  userId: string;
  type: AuthTokenType;
  ttlMinutes: number;
}): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashAuthToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + params.ttlMinutes * 60 * 1000);

  await prisma.$transaction([
    prisma.authToken.updateMany({
      where: {
        userId: params.userId,
        type: params.type,
        consumedAt: null,
      },
      data: { consumedAt: now },
    }),
    prisma.authToken.create({
      data: {
        userId: params.userId,
        type: params.type,
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  return { rawToken, expiresAt };
}

export async function consumeAuthToken(params: {
  rawToken: string;
  type: AuthTokenType;
}): Promise<{ userId: string; tokenId: string } | null> {
  const trimmed = params.rawToken.trim();
  if (trimmed.length < 32 || trimmed.length > 256) {
    return null;
  }

  const tokenHash = hashAuthToken(trimmed);
  const now = new Date();

  const record = await prisma.authToken.findFirst({
    where: {
      tokenHash,
      type: params.type,
      consumedAt: null,
      expiresAt: { gt: now },
    },
    select: { id: true, userId: true },
  });

  if (!record) return null;

  const updated = await prisma.authToken.updateMany({
    where: {
      id: record.id,
      consumedAt: null,
    },
    data: { consumedAt: now },
  });

  if (updated.count !== 1) {
    return null;
  }

  return { userId: record.userId, tokenId: record.id };
}