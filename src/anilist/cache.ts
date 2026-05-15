import { createHash } from 'node:crypto';
import { createRateLimiter } from '../middleware/rate-limit';
import { eq } from 'drizzle-orm';
import { getDb } from '../db';
import { seasonCache } from '../db/schema';

export interface CacheEntry {
  payload: string;
  expiresAt: number;
}

/** Hash a query+variables string into a deterministic cache key. */
export function makeCacheKey(query: string, variables?: Record<string, unknown>): string {
  const raw = query + '|' + (variables ? JSON.stringify(variables) : '');
  return createHash('sha256').update(raw).digest('hex');
}

/** Separate rate limiter for the proxy endpoint: 300 req/min per IP. */
export const proxyRateLimiter = createRateLimiter(300, 60_000);

export class LruCache {
  private readonly maxSize: number;
  private readonly ttlMs: number;
  private readonly store = new Map<string, CacheEntry>();

  constructor(maxSize = 1000, ttlMs = 3600_000) {
    this.maxSize = maxSize;
    this.ttlMs = ttlMs;
  }

  /** Returns whether key is in cache and not expired. */
  has(key: string): boolean {
    const entry = this.store.get(key);
    if (!entry) return false;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return false;
    }
    return true;
  }

  get(key: string): string | null {
    if (!this.has(key)) return null;
    const entry = this.store.get(key)!;
    this.store.delete(key);
    this.store.set(key, entry); // move to front
    return entry.payload;
  }

  set(key: string, payload: string): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxSize) {
      const keys = Array.from(this.store.keys());
      const oldestKey = keys[0];
      if (oldestKey) this.store.delete(oldestKey);
    }
    this.store.set(key, {
      payload,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  /** Warm the cache from SQLite on server boot. */
  async warmFromDb(): Promise<void> {
    const db = getDb();
    const rows = await db
      .select({
        key: seasonCache.key,
        payload: seasonCache.payload,
        fetchedAt: seasonCache.fetchedAt,
      })
      .from(seasonCache)
      .all() as Array<{ key: string; payload: string; fetchedAt: Date }>;

    const now = Date.now();
    for (const row of rows) {
      const ttlRemaining = this.ttlMs - (now - row.fetchedAt.getTime());
      if (ttlRemaining > 0) {
        this.store.set(row.key, {
          payload: row.payload,
          expiresAt: now + ttlRemaining,
        });
      }
    }
    console.log(`[AniList cache] warmed ${this.store.size} entries`);
  }

  /** Persist a single entry to SQLite for restart survival. */
  async saveToDb(key: string, payload: string): Promise<void> {
    const db = getDb();
    await db
      .insert(seasonCache)
      .values({ key, payload, fetchedAt: new Date() })
      .onConflictDoUpdate({
        target: [seasonCache.key],
        set: { payload, fetchedAt: new Date() },
      });
  }

  size(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  /**
   * Lookup: memory → DB → fetch from AniList with retry.
   * Returns parsed JSON response.
   */
  async fetch(
    query: string,
    variables?: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const cacheKey = makeCacheKey(query, variables);

    // 1. Memory cache
    const mem = this.get(cacheKey);
    if (mem) return JSON.parse(mem);

    // 2. SQLite cache
    const db = getDb();
    const rows = await db
      .select({ payload: seasonCache.payload })
      .from(seasonCache)
      .where(eq(seasonCache.key, cacheKey))
      .limit(1) as Array<{ payload: string }>;

    if (rows.length > 0) {
      this.set(cacheKey, rows[0].payload);
      return JSON.parse(rows[0].payload);
    }

    // 3. Fetch from AniList with retry
    return aniListFetch(this, cacheKey, query, variables);
  }
}

/** Fetch from AniList with exponential backoff on 429. */
async function aniListFetch(
  cache: LruCache,
  cacheKey: string,
  query: string,
  variables?: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  let lastRetryAfter = 0;

  for (let attempt = 0; attempt < 4; attempt++) {
    if (lastRetryAfter > 0) {
      await sleep(lastRetryAfter);
    }

    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'SaltyChart',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
    });

    if (res.status === 429) {
      const retryAfter = res.headers.get('Retry-After');
      lastRetryAfter = retryAfter
        ? Math.min(parseInt(retryAfter, 10) * 1000, 30_000)
        : Math.min(1_000 * Math.pow(2, attempt) + jitter(0, 1000), 30_000);
      continue;
    }

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`AniList error ${res.status}: ${text}`);
    }

    const data = (await res.json()) as Record<string, unknown>;
    const payload = JSON.stringify(data);
    cache.set(cacheKey, payload);
    cache.saveToDb(cacheKey, payload).catch(() => {});
    return data;
  }

  throw new Error('AniList rate limited (429) after max retries');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function jitter(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min)) + min;
}
