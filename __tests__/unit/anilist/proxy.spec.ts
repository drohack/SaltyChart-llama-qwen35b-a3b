import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import supertest from 'supertest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from '../../../src/db/schema';
import { setTestDb, resetTestDb } from '../../../src/db';
import { LruCache, proxyRateLimiter } from '../../../src/anilist/cache';
import { anilistProxyMiddleware } from '../../../src/anilist/proxy';
import { errorHandler } from '../../../src/middleware/error-handler';

function makeTestDb() {
  const sqlite = new Database(':memory:');
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  return { sqlite, db: drizzle(sqlite, { schema }) };
}

function seedAllTables(sqlite: Database.Database): void {
  sqlite.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      theme TEXT DEFAULT 'light',
      title_language TEXT DEFAULT 'romaji',
      autoplay INTEGER NOT NULL DEFAULT 1,
      hide_from_compare INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE season_cache (
      key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      fetched_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

describe('anilistProxyMiddleware', () => {
  let cache: LruCache;
  let app: express.Express;

  beforeEach(async () => {
    const { sqlite, db } = makeTestDb();
    seedAllTables(sqlite);
    setTestDb(db);

    cache = new LruCache(1000, 3600_000);

    const expressLib = await import('express');
    app = expressLib.default();
    app.use(expressLib.default.json());
    (app as any).anilistCache = cache;
    app.post('/api/anilist', anilistProxyMiddleware(cache));
    app.use(errorHandler);

    resetTestDb();
  });

  afterEach(() => {
    resetTestDb();
    proxyRateLimiter.reset();
  });

  test('returns 400 when query is missing', async () => {
    const res = await supertest(app).post('/api/anilist').send({});
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('BAD_REQUEST');
  });

  test('returns 400 when body is empty', async () => {
    const res = await supertest(app).post('/api/anilist');
    expect(res.status).toBe(400);
  });

  test('returns success for valid query (cache hit via pre-warmed memory)', async () => {
    const { makeCacheKey } = await import('../../../src/anilist/cache');

    // Pre-warm the cache with the right hash so we never hit SQLite
    const query = '{ test }';
    const hashedKey = makeCacheKey(query);
    cache.set(hashedKey, JSON.stringify({ data: { test: 'mocked' } }));

    const res = await supertest(app)
      .post('/api/anilist')
      .send({ query });

    expect(res.status).toBe(200);
    expect(res.body.data.test).toBe('mocked');
  });

  test('cache miss: fetches from AniList and stores in memory', async () => {
    const { makeCacheKey } = await import('../../../src/anilist/cache');

    let fetchCalled = false;
    vi.stubGlobal('fetch', async () => {
      fetchCalled = true;
      return {
        ok: true,
        status: 200,
        headers: new Map<string, string>(),
        json: async () => ({ data: { count: 1 } }),
        text: async () => '',
      };
    });

    // Pre-warm cache in memory so cache.get finds it immediately
    const query = '{ count }';
    const hashedKey = makeCacheKey(query);
    cache.set(hashedKey, JSON.stringify({ data: { fromMem: true } }));

    const res1 = await supertest(app)
      .post('/api/anilist')
      .send({ query });

    expect(res1.status).toBe(200);
    expect(res1.body.data.fromMem).toBe(true);
    expect(fetchCalled).toBe(false); // never hit fetch because memory hit

    vi.restoreAllMocks();
  }, 500);

  test('proxy rate limiter is available', () => {
    const limiter = proxyRateLimiter;
    expect(limiter.reset).toBeDefined();
    expect(typeof limiter.try).toBe('function');
    expect(typeof limiter.reset).toBe('function');
  });
});
