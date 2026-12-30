import "server-only";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
  backend: "redis" | "memory";
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const MAX_MEMORY_BUCKETS = 5000;
const memoryBuckets = new Map<string, MemoryBucket>();

function pruneMemoryBuckets(now: number): void {
  if (memoryBuckets.size < MAX_MEMORY_BUCKETS) return;
  for (const [key, bucket] of memoryBuckets.entries()) {
    if (bucket.resetAt <= now) {
      memoryBuckets.delete(key);
    }
  }
  if (memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
    const oldestKey = memoryBuckets.keys().next().value;
    if (oldestKey) memoryBuckets.delete(oldestKey);
  }
}

async function checkRedisRestRateLimit(
  redisUrl: string,
  redisToken: string,
  key: string,
  limit: number,
  windowSec: number
): Promise<RateLimitResult | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);

  try {
    const response = await fetch(`${redisUrl.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, String(windowSec), "NX"],
        ["TTL", key],
      ]),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) return null;

    const payload = (await response.json()) as Array<{ result?: number }>;
    const count = Number(payload[0]?.result ?? 1);
    const ttl = Math.max(1, Number(payload[2]?.result ?? windowSec));

    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfterSec: count <= limit ? 0 : ttl,
      backend: "redis",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkRateLimit(params: {
  namespace: string;
  identifier: string;
  limit: number;
  windowSec: number;
}): Promise<RateLimitResult> {
  const scopedKey = `nivas:rl:${params.namespace}:${params.identifier}`;
  const redisUrl = process.env.REDIS_REST_URL;
  const redisToken = process.env.REDIS_REST_TOKEN;

  if (redisUrl && redisToken) {
    const redisResult = await checkRedisRestRateLimit(
      redisUrl,
      redisToken,
      scopedKey,
      params.limit,
      params.windowSec
    );
    if (redisResult) return redisResult;
  }

  const now = Date.now();
  pruneMemoryBuckets(now);

  const existing = memoryBuckets.get(scopedKey);
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(scopedKey, {
      count: 1,
      resetAt: now + params.windowSec * 1000,
    });
    return {
      allowed: true,
      remaining: Math.max(0, params.limit - 1),
      retryAfterSec: 0,
      backend: "memory",
    };
  }

  existing.count += 1;
  const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));

  return {
    allowed: existing.count <= params.limit,
    remaining: Math.max(0, params.limit - existing.count),
    retryAfterSec: existing.count <= params.limit ? 0 : retryAfterSec,
    backend: "memory",
  };
}