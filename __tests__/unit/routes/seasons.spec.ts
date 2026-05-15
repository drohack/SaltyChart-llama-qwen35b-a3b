import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import supertest from 'supertest';
import { LruCache } from '../../../src/anilist/cache';
import { errorHandler } from '../../../src/middleware/error-handler';

describe('seasons routes', () => {
  let cache: LruCache;
  let app: express.Express;

  beforeEach(async () => {
    cache = new LruCache(1000, 3600_000);

    const expressLib = await import('express');
    const corsLib = await import('cors');

    app = expressLib.default();
    app.use(corsLib.default());
    app.use(expressLib.default.json());
    (app as any).anilistCache = cache;

    const seasonsRoutes = await import('../../../src/routes/seasons');
    app.use('/api/seasons', seasonsRoutes.default);
    app.use(errorHandler);
  });

  afterEach(() => {
    cache.clear();
  });

  // Current season
  test('GET /api/seasons/current returns the correct season', () => {
    const month = new Date().getMonth();
    const expectedSeason =
      month >= 2 && month <= 4 ? 'SPRING'
      : month >= 5 && month <= 7 ? 'SUMMER'
      : month >= 8 && month <= 10 ? 'FALL'
      : 'WINTER';
    const year = new Date().getFullYear();

    const res = supertest(app).get('/api/seasons/current');
    return res.then((r) => {
      expect(r.status).toBe(200);
      expect(r.body.season).toBe(expectedSeason);
      expect(r.body.year).toBe(year);
    });
  });

  test('GET /api/seasons/current returns WINTER for January', async () => {
    const mockDate = new Date('2025-01-15T00:00:00Z').getTime();
    vi.setSystemTime(mockDate);
    const res = await supertest(app).get('/api/seasons/current');
    expect(res.status).toBe(200);
    expect(res.body.season).toBe('WINTER');
    expect(res.body.year).toBe(2025);
  });

  test('GET /api/seasons/current returns SPRING for April', async () => {
    const mockDate = new Date('2025-04-15T00:00:00Z').getTime();
    vi.setSystemTime(mockDate);
    const res = await supertest(app).get('/api/seasons/current');
    expect(res.status).toBe(200);
    expect(res.body.season).toBe('SPRING');
  });

  test('GET /api/seasons/current returns SUMMER for July', async () => {
    const mockDate = new Date('2025-07-15T00:00:00Z').getTime();
    vi.setSystemTime(mockDate);
    const res = await supertest(app).get('/api/seasons/current');
    expect(res.status).toBe(200);
    expect(res.body.season).toBe('SUMMER');
  });

  test('GET /api/seasons/current returns FALL for October', async () => {
    const mockDate = new Date('2025-10-15T00:00:00Z').getTime();
    vi.setSystemTime(mockDate);
    const res = await supertest(app).get('/api/seasons/current');
    expect(res.status).toBe(200);
    expect(res.body.season).toBe('FALL');
  });

  // Cache not initialized
  test('GET /api/seasons/:season/:year/anime returns 500 when cache not initialized', async () => {
    const appNoCache = express();
    appNoCache.use(express.json());
    const seasonsRoutes = await import('../../../src/routes/seasons');
    appNoCache.use('/api/seasons', seasonsRoutes.default);
    appNoCache.use(errorHandler);

    const res = await supertest(appNoCache).get('/api/seasons/WINTER/2025/anime');
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('SERVER_ERROR');
  });

  // Watchlist endpoint
  test('GET /api/seasons/:season/:year/watchlist returns watchlist data', async () => {
    class TestCache extends LruCache {
      override async fetch(
        _query: string,
        _variables?: Record<string, unknown>,
      ): Promise<Record<string, unknown>> {
        return {
          data: {
            Page: {
              media: [
                {
                  id: 10,
                  title: { romaji: 'Test Anime', english: 'Test Anime EN', native: 'テスト' },
                  coverImage: { extraLarge: 'https://cover.jpg' },
                  format: 'TV',
                  genres: ['Action'],
                  isAdult: false,
                  trailer: null,
                  averageScore: 80,
                },
              ],
            },
          },
        };
      }
    }

    const testCache = new TestCache();
    (app as any).anilistCache = testCache;

    const res = await supertest(app)
      .get('/api/seasons/SUMMER/2025/watchlist');

    expect(res.status).toBe(200);
    expect(res.body.watchlist).toBeDefined();
    expect(Array.isArray(res.body.watchlist)).toBe(true);
    expect(res.body.watchlist.length).toBe(1);
    expect(res.body.watchlist[0].id).toBe(10);
    expect(res.body.watchlist[0].inWatchlist).toBe(false);
  });

  // Anime endpoint
  test('GET /api/seasons/WINTER/2025/anime returns anime data from cache', async () => {
    class TestCache extends LruCache {
      override async fetch(
        _query: string,
        _variables?: Record<string, unknown>,
      ): Promise<Record<string, unknown>> {
        return {
          data: {
            Page: {
              media: [
                {
                  id: 1,
                  title: { romaji: 'Test Anime', english: 'Test Anime EN', native: 'テストアニメ' },
                  coverImage: { extraLarge: 'https://cover.jpg', large: 'https://cover-sm.jpg' },
                  description: 'A test anime',
                  format: 'TV',
                  genres: ['Action', 'Adventure'],
                  isAdult: false,
                  trailer: { id: 'abc123' },
                  averageScore: 85,
                },
                {
                  id: 2,
                  title: { romaji: 'Movie Anime', english: null, native: 'ムービー' },
                  coverImage: { extraLarge: 'https://movie.jpg', large: null },
                  description: null,
                  format: 'MOVIE',
                  genres: ['Comedy'],
                  isAdult: true,
                  trailer: null,
                  averageScore: null,
                },
              ],
            },
          },
        };
      }
    }

    const testCache = new TestCache();
    (app as any).anilistCache = testCache;

    const res = await supertest(app)
      .get('/api/seasons/WINTER/2025/anime');

    expect(res.status).toBe(200);
    expect(res.body.anime.length).toBe(2);
    expect(res.body.anime[0].id).toBe(1);
    expect(res.body.anime[0].title.romaji).toBe('Test Anime');
    expect(res.body.anime[0].cover).toBe('https://cover.jpg');
    expect(res.body.anime[0].score).toBe(85);
    expect(res.body.anime[0].genres).toEqual(['Action', 'Adventure']);
    expect(res.body.anime[0].isAdult).toBe(false);
    expect(res.body.anime[0].trailerId).toBe('abc123');
    expect(res.body.anime[0].format).toBe('TV');
    expect(res.body.anime[0].inWatchlist).toBe(false);

    expect(res.body.anime[1].id).toBe(2);
    expect(res.body.anime[1].title.english).toBeNull();
    expect(res.body.anime[1].cover).toBe('https://movie.jpg');
    expect(res.body.anime[1].description).toBe('');
    expect(res.body.anime[1].isAdult).toBe(true);
    expect(res.body.anime[1].trailerId).toBeNull();
    expect(res.body.anime[1].score).toBeNull();
  });

  // Sequel/prequel detection via relations
  test('GET /api/seasons/:season/:year/anime returns isSequel when anime has sequel/prequel relations', async () => {
    class TestCache extends LruCache {
      override async fetch(
        _query: string,
        _variables?: Record<string, unknown>,
      ): Promise<Record<string, unknown>> {
        return {
          data: {
            Page: {
              media: [
                {
                  id: 100,
                  title: { romaji: 'Sequel Anime', english: 'Sequel Anime', native: 'シーカー' },
                  coverImage: { extraLarge: 'https://seq.jpg', large: null },
                  description: 'The sequel',
                  format: 'TV',
                  genres: ['Action'],
                  isAdult: false,
                  trailer: null,
                  averageScore: 70,
                  relations: {
                    edges: [{ relationType: 'SEQUEL', node: { id: 200 } }],
                  },
                },
                {
                  id: 99,
                  title: { romaji: 'Prequel Anime', english: 'Prequel Anime', native: 'プリカー' },
                  coverImage: { extraLarge: 'https://preq.jpg', large: null },
                  description: 'The prequel',
                  format: 'TV',
                  genres: ['Action'],
                  isAdult: false,
                  trailer: null,
                  averageScore: 75,
                  relations: {
                    edges: [{ relationType: 'PREQUEL', node: { id: 98 } }],
                  },
                },
                {
                  id: 1,
                  title: { romaji: 'Normal Anime', english: 'Normal', native: '通常' },
                  coverImage: { extraLarge: 'https://norm.jpg', large: null },
                  description: 'No relations',
                  format: 'TV',
                  genres: ['Action'],
                  isAdult: false,
                  trailer: null,
                  averageScore: 80,
                  relations: { edges: [] },
                },
              ],
            },
          },
        };
      }
    }

    const testCache = new TestCache();
    (app as any).anilistCache = testCache;

    const res = await supertest(app)
      .get('/api/seasons/WINTER/2025/anime');

    expect(res.status).toBe(200);
    expect(res.body.anime.find((a: any) => a.id === 100)?.isSequel).toBe(true);
    expect(res.body.anime.find((a: any) => a.id === 99)?.isSequel).toBe(true);
    expect(res.body.anime.find((a: any) => a.id === 1)?.isSequel).toBe(false);
  });

  // Seasons list — now returns hardcoded data (AniList has no seasons list endpoint)
  test('GET /api/seasons/list returns season/year combos sorted by year desc', async () => {
    const res = await supertest(app).get('/api/seasons/list');

    expect(res.status).toBe(200);
    const seasons = res.body.seasons;
    expect(Array.isArray(seasons)).toBe(true);
    const currentYear = new Date().getFullYear();
    // Should return 5 years × 4 seasons = 20 entries
    expect(seasons.length).toBe(20);
    // Order: grouped by season, each year descending within
    expect(seasons[0]).toEqual({ season: 'WINTER', year: currentYear });
    expect(seasons[4]).toEqual({ season: 'WINTER', year: currentYear - 4 });
    expect(seasons[5]).toEqual({ season: 'SPRING', year: currentYear });
    expect(seasons[9]).toEqual({ season: 'SPRING', year: currentYear - 4 });
    expect(seasons[15]).toEqual({ season: 'FALL', year: currentYear });
    expect(seasons[19]).toEqual({ season: 'FALL', year: currentYear - 4 });
  });

  // userId param is reserved
  test('GET /api/seasons/:season/:year/anime accepts userId query param (reserved)', async () => {
    class TestCache extends LruCache {
      override async fetch(
        _query: string,
        _variables?: Record<string, unknown>,
      ): Promise<Record<string, unknown>> {
        return {
          data: {
            Page: {
              media: [],
            },
          },
        };
      }
    }

    const testCache = new TestCache();
    (app as any).anilistCache = testCache;

    const res = await supertest(app)
      .get('/api/seasons/WINTER/2025/anime')
      .query({ userId: '123' });

    expect(res.status).toBe(200);
    expect(res.body.anime).toEqual([]);
  });
});
