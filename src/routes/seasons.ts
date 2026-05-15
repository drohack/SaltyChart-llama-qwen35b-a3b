import express, { type Request, type Response, type NextFunction } from 'express';
import { LruCache } from '../anilist/cache';

const router = express.Router();

/** GraphQL query to fetch anime list for a specific season/year. */
const SEASON_ANIME_QUERY = `
  query($season: MediaSeason, $year: Int) {
    Page(page: 1, perPage: 500) {
      media(type: ANIME, season: $season, seasonYear: $year) {
        id
        title {
          romaji
          english
          native
        }
        coverImage {
          extraLarge
          large
        }
        description(asHtml: false)
        format
        genres
        isAdult
        trailer { id }
        averageScore
        relations {
          edges {
            relationType
            node { id }
          }
        }
      }
    }
  }
`;

/** GraphQL query to list all available season/year combinations. */
const SEASONS_LIST_QUERY = `
  query {
    MediaSeasonCollection {
      season, year
    }
  }
`;

/**
 * GET /api/seasons/current
 * Returns the current real-world season.
 */
router.get('/current', (_req: Request, res: Response) => {
  const month = new Date().getMonth();
  const year = new Date().getFullYear();
  let season: string;

  if (month >= 2 && month <= 4) season = 'SPRING';
  else if (month >= 5 && month <= 7) season = 'SUMMER';
  else if (month >= 8 && month <= 10) season = 'FALL';
  else season = 'WINTER';

  res.json({ season, year });
});

/**
 * GET /api/seasons/list
 * Returns available season/year combinations from AniList.
 * Note: AniList has no endpoint to list all seasons, so we return a fixed set.
 */
router.get('/list', (_req: Request, res: Response) => {
  const seasons: Array<{ season: string; year: number }> = [];
  const currentYear = new Date().getFullYear();
  for (const s of ['WINTER', 'SPRING', 'SUMMER', 'FALL']) {
    for (let y = currentYear; y >= currentYear - 4; y--) {
      seasons.push({ season: s, year: y });
    }
  }
  res.json({ seasons });
});

/**
 * GET /api/seasons/:season/:year/watchlist?userId=...
 * Returns the current user's watchlist entries for a season/year.
 * Optional query param: userId — reserved for future watchlist integration.
 */
router.get('/:season/:year/watchlist', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { season, year } = req.params as { season: string; year: string };
    const { userId } = req.query as { userId?: string };
    const cache = (req.app as any).anilistCache as LruCache;
    if (!cache) {
      res.status(500).json({ error: 'Cache not initialized', code: 'SERVER_ERROR' });
      return;
    }

    const variables = {
      season: season.toUpperCase(),
      year: parseInt(year, 10),
    };

    // Fetch the anime list so we can tag each entry with inWatchlist
    const result = await cache.fetch(SEASON_ANIME_QUERY, variables);
    const media = result.data?.Page?.media as Array<{ id: number }> | undefined;
    const animeIds = new Set((media || []).map((m) => m.id));

    // userId param is reserved for future watchlist integration
    // For now, return empty watchlist (M4 will populate this)
    void userId;
    void animeIds;

    const watchlist = (media || []).map((m) => ({
      id: m.id,
      inWatchlist: false,
    }));

    res.json({ watchlist });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/seasons/:season/:year/anime
 * Returns cached anime list for a specific season/year.
 * Optional query param: userId — reserved for future watchlist integration.
 */
router.get('/:season/:year/anime', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { season, year } = req.params as { season: string; year: string };
    const cache = (req.app as any).anilistCache as LruCache;
    if (!cache) {
      res.status(500).json({ error: 'Cache not initialized', code: 'SERVER_ERROR' });
      return;
    }

    const variables = {
      season: season.toUpperCase(),
      year: parseInt(year, 10),
    };

    // Use cache.fetch which does: memory → DB → AniList with retry
    const result = await cache.fetch(SEASON_ANIME_QUERY, variables);

    const media = result.data?.Page?.media as Array<{
      id: number;
      title: { romaji: string; english: string | null; native: string };
      coverImage: { extraLarge: string; large: string };
      description: string | null;
      format: string;
      genres: string[];
      isAdult: boolean;
      trailer: { id: string } | null;
      averageScore: number | null;
      relations: {
        edges: Array<{ relationType: string; node: { id: number } }>;
      };
    }> | undefined;

    // userId param is reserved for future watchlist integration (M4)
    void req.query.userId;

    const RELATED_RELATION_TYPES = new Set(['SEQUEL', 'PREQUEL', 'SIDE_STORY', 'SPINOFF']);

    function hasRelatedRelation(relations: { edges: Array<{ relationType: string; node: { id: number } }> } | undefined): boolean {
      if (!relations?.edges) return false;
      return relations.edges.some(e => RELATED_RELATION_TYPES.has(e.relationType));
    }

    const anime = (media || []).map((m) => ({
      id: m.id,
      title: m.title,
      cover: m.coverImage?.extraLarge || m.coverImage?.large || null,
      description: m.description || '',
      genres: m.genres || [],
      isAdult: m.isAdult || false,
      trailerId: m.trailer?.id || null,
      score: m.averageScore || null,
      format: m.format || 'TV',
      inWatchlist: false,
      isSequel: hasRelatedRelation(m.relations),
    }));

    res.json({ anime });
  } catch (err) {
    next(err);
  }
});

export default router;
