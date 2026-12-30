import "server-only";

const REDIS_TIMEOUT_MS = 1200;

export const PUBLISHED_LISTINGS_CACHE_KEY = "nivas:cache:listings:published:v1";

function getRedisConfig(): { url: string; token: string } | null {
  const url = process.env.REDIS_REST_URL?.trim();
  const token = process.env.REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

async function runRedisPipeline(
  commands: string[][]
): Promise<Array<{ result?: unknown }> | null> {
  const config = getRedisConfig();
  if (!config) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REDIS_TIMEOUT_MS);

  try {
    const response = await fetch(`${config.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) return null;
    return (await response.json()) as Array<{ result?: unknown }>;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  const payload = await runRedisPipeline([["GET", key]]);
  const raw = payload?.[0]?.result;
  if (typeof raw !== "string" || !raw) return null;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setCachedJson<T>(
  key: string,
  value: T,
  ttlSec: number
): Promise<void> {
  const safeTtl = Math.max(10, Math.min(3600, Math.floor(ttlSec)));
  await runRedisPipeline([["SET", key, JSON.stringify(value), "EX", String(safeTtl)]]);
}

export async function deleteCacheKey(key: string): Promise<void> {
  await runRedisPipeline([["DEL", key]]);
}

export async function invalidatePublishedListingsCache(): Promise<void> {
  await deleteCacheKey(PUBLISHED_LISTINGS_CACHE_KEY);
}