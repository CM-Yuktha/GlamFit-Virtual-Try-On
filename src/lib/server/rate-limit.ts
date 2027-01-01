import { NextResponse } from "next/server";

type BucketEntry = number[];

const buckets = new Map<string, BucketEntry>();
const MAX_KEYS = 2_000;

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

function envLimit(name: string, fallback: number): number {
  const raw = Number(process.env[name]);
  return Number.isInteger(raw) && raw > 0 ? raw : fallback;
}

export const RATE_LIMITS = {
  makeup: {
    get limit() {
      return envLimit("RATE_LIMIT_MAKEUP_MAX", 20);
    },
    windowMs: 60_000,
  },
  clothes: {
    get limit() {
      return envLimit("RATE_LIMIT_CLOTHES_MAX", 6);
    },
    windowMs: 60_000,
  },
} as const;

function prune(now: number, windowMs: number) {
  if (buckets.size < MAX_KEYS) return;
  for (const [key, timestamps] of buckets.entries()) {
    const active = timestamps.filter((t) => now - t < windowMs);
    if (active.length === 0) buckets.delete(key);
    else buckets.set(key, active);
  }
}

export function checkRateLimit(
  bucket: keyof typeof RATE_LIMITS,
  userId: string,
  now = Date.now(),
): RateLimitResult {
  const { limit, windowMs } = RATE_LIMITS[bucket];
  prune(now, windowMs);
  const key = `${bucket}:${userId}`;
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000),
    );
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  recent.push(now);
  buckets.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    retryAfterSeconds: 0,
  };
}

export function rateLimitResponse(retryAfterSeconds: number) {
  return NextResponse.json(
    {
      error: `Too many requests. Please wait ${retryAfterSeconds} second${retryAfterSeconds === 1 ? "" : "s"} before trying again.`,
    },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds) },
    },
  );
}

export function resetRateLimits() {
  buckets.clear();
}
