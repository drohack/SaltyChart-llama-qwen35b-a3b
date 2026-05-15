import { LruCache } from './cache';
import { proxyRateLimiter } from './cache';
import type { Request, Response, NextFunction } from 'express';
import { createError } from '../middleware/error-handler';

/**
 * Express middleware that proxies GraphQL requests to AniList with caching.
 * Mount at: app.use('/api/anilist', anilistProxyMiddleware(cache))
 */
export function anilistProxyMiddleware(cache: LruCache) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // Rate limit proxy endpoint: 300 req/min per IP
    if (proxyRateLimiter.try(req)) {
      next(createError('Too many requests', 'RATE_LIMITED', 429));
      return;
    }

    const body = (req.body as { query?: string; variables?: Record<string, unknown> }) || {};
    const { query, variables } = body;

    if (!query) {
      res.status(400).json({ error: 'Missing query', code: 'BAD_REQUEST' });
      return;
    }

    try {
      const result = await cache.fetch(query, variables);
      res.json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      const code = message.includes('429')
        ? 'RATE_LIMITED'
        : message.includes('AniList error')
          ? 'UPSTREAM_ERROR'
          : 'SERVER_ERROR';
      next(createError(message, code, message.includes('429') ? 429 : message.includes('AniList error') ? 502 : 500));
    }
  };
}
