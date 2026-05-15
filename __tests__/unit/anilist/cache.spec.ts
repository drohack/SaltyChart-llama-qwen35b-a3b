import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import {
  LruCache,
  makeCacheKey,
  proxyRateLimiter,
} from '../../../src/anilist/cache';
import { createRateLimiter } from '../../../src/middleware/rate-limit';
import { setTestDb, resetTestDb } from '../../../src/db';

import * as schema from '../../../src/db/schema';

function makeTestDb() {
  const sqlite = new Database(':memory:');
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  // Create season_cache table
  sqlite.exec(`
    CREATE TABLE season_cache (
      key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      fetched_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  return { sqlite, db: drizzle(sqlite, { schema }) };
}

describe('makeCacheKey', () => {
  test('produces a deterministic hash for identical inputs', () => {
    const query = '{ test }';
    const key1 = makeCacheKey(query);
    const key2 = makeCacheKey(query);
    expect(key1).toBe(key2);
    expect(key1.length).toBe(64); // SHA-256 hex length
  });

  test('produces different hashes for different queries', () => {
    const key1 = makeCacheKey('{ a }');
    const key2 = makeCacheKey('{ b }');
    expect(key1).not.toBe(key2);
  });

  test('produces same hash with or without undefined variables', () => {
    const query = '{ test }';
    const key1 = makeCacheKey(query);
    const key2 = makeCacheKey(query, undefined);
    expect(key1).toBe(key2);
  });

  test('produces different hashes for different variables', () => {
    const key1 = makeCacheKey('{ test }', { season: 'SPRING' });
    const key2 = makeCacheKey('{ test }', { season: 'SUMMER' });
    expect(key1).not.toBe(key2);
  });
});

describe('LruCache', () => {
  let cache: LruCache;

  beforeEach(() => {
    cache = new LruCache(3, 3600_000); // 3 entries for LRU eviction tests
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('set/get stores and retrieves a value', () => {
    cache.set('key1', JSON.stringify({ data: 'value' }));
    const result = cache.get('key1');
    expect(result).toBe(JSON.stringify({ data: 'value' }));
  });

  test('get returns null for missing key', () => {
    expect(cache.get('nonexistent')).toBeNull();
  });

  test('has returns true for stored key', () => {
    cache.set('key1', 'payload');
    expect(cache.has('key1')).toBe(true);
  });

  test('has returns false for missing key', () => {
    expect(cache.has('nonexistent')).toBe(false);
  });

  test('LRU eviction: oldest entry is evicted when full', () => {
    cache.set('a', 'payload-a');
    cache.set('b', 'payload-b');
    cache.set('c', 'payload-c');
    // Cache is full (3 entries)
    cache.set('d', 'payload-d'); // Should evict 'a' (oldest)

    expect(cache.get('a')).toBeNull();
    expect(cache.get('d')).toBe('payload-d');
  });

  test('access moves entry to front (most recently used)', () => {
    cache.set('a', 'payload-a');
    cache.set('b', 'payload-b');
    cache.set('c', 'payload-c');

    cache.get('a'); // Access 'a' — should become most recently used

    cache.set('d', 'payload-d'); // Should evict 'b' (next oldest after 'a')

    expect(cache.get('a')).toBe('payload-a');
    expect(cache.get('b')).toBeNull();
    expect(cache.get('d')).toBe('payload-d');
  });

  test('TTL: expired entries are not returned', () => {
    vi.useFakeTimers();
    const shortCache = new LruCache(1000, 50); // 50ms TTL
    shortCache.set('key1', 'payload');
    expect(shortCache.has('key1')).toBe(true);

    vi.advanceTimersByTime(60);

    expect(shortCache.has('key1')).toBe(false);
    expect(shortCache.get('key1')).toBeNull();
    vi.restoreAllMocks();
  }, 500);

  test('update existing key moves to front without evicting', () => {
    cache.set('a', 'old');
    cache.set('b', 'payload-b');
    cache.set('c', 'payload-c');

    cache.set('a', 'new-a'); // Update existing — should not evict 'b'

    expect(cache.size()).toBe(3);
    expect(cache.get('a')).toBe('new-a');
  });

  test('size returns current cache size', () => {
    expect(cache.size()).toBe(0);
    cache.set('a', 'payload');
    expect(cache.size()).toBe(1);
    cache.set('b', 'payload');
    expect(cache.size()).toBe(2);
  });

  test('warmFromDb loads entries from SQLite', async () => {
    // Create isolated test DB with proper schema
    const sqlite = new Database(':memory:');
    sqlite.pragma('journal_mode = WAL');
    sqlite.exec(`
      CREATE TABLE season_cache (
        key TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        fetched_at INTEGER NOT NULL
      )
    `);
    const ts = Date.now();
    const stmt = sqlite.prepare(
      'INSERT INTO season_cache (key, payload, fetched_at) VALUES (?, ?, ?)',
    );
    stmt.run('hash1', '{"test":true}', ts);

    const testDb = drizzle(sqlite, { schema });
    setTestDb(testDb);

    const cache2 = new LruCache(1000, 3600_000);
    await cache2.warmFromDb();
    sqlite.close();
    resetTestDb();

    expect(cache2.size()).toBe(1);
    expect(cache2.get('hash1')).toBe('{"test":true}');
  }, 500);
});

describe('proxyRateLimiter', () => {
  test('returns false (allowed) for the first request', () => {
    const limiter = createRateLimiter(5, 60_000);
    const mockReq = { ip: '1.2.3.4', socket: { address: '1.2.3.4' } } as any;
    expect(limiter.try(mockReq)).toBe(false);
  });

  test('returns true (limited) after exceeding max requests', () => {
    const limiter = createRateLimiter(3, 60_000);
    const mockReq = { ip: '1.2.3.4', socket: { address: '1.2.3.4' } } as any;

    for (let i = 0; i < 3; i++) {
      expect(limiter.try(mockReq)).toBe(false); // 3 requests allowed
    }
    expect(limiter.try(mockReq)).toBe(true); // 4th is rate limited
  });

  test('rate limits are per-IP', () => {
    const limiter = createRateLimiter(2, 60_000);

    const req1 = { ip: '1.1.1.1', socket: { address: '1.1.1.1' } } as any;
    const req2 = { ip: '2.2.2.2', socket: { address: '2.2.2.2' } } as any;

    limiter.try(req1);
    limiter.try(req1);
    expect(limiter.try(req1)).toBe(true); // 1.1.1.1 is limited

    expect(limiter.try(req2)).toBe(false); // 2.2.2.2 still allowed
  });

  test('reset clears all counters', () => {
    const limiter = createRateLimiter(2, 60_000);
    const mockReq = { ip: '1.2.3.4', socket: { address: '1.2.3.4' } } as any;

    limiter.try(mockReq);
    limiter.try(mockReq);
    expect(limiter.try(mockReq)).toBe(true); // limited

    limiter.reset();
    expect(limiter.try(mockReq)).toBe(false); // allowed again after reset
  });
});
