const API_BASE = '/api';

interface SeasonCurrentResponse {
  season: string;
  year: number;
}

interface SeasonsListResponse {
  seasons: Array<{ season: string; year: number }>;
}

interface SeasonsAnimeResponse {
  anime: Array<{
    id: number;
    title: { romaji: string; english: string | null; native: string };
    cover: string | null;
    description: string;
    genres: string[];
    isAdult: boolean;
    trailerId: string | null;
    score: number | null;
    format: string;
    inWatchlist: boolean;
  }>;
}

interface WatchlistResponse {
  watchlist: Array<{ id: number; inWatchlist: boolean }>;
}

export async function fetchApi<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const token = localStorage.getItem('auth_token');
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options?.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw { code: body?.code || 'API_ERROR', message: body?.error || res.statusText };
  }

  return res.json();
}

export async function seasonsCurrent(): Promise<SeasonCurrentResponse> {
  return fetchApi<SeasonCurrentResponse>('/seasons/current');
}

export async function seasonsList(): Promise<SeasonsListResponse> {
  return fetchApi<SeasonsListResponse>('/seasons/list');
}

interface SeasonsAnimeWithWatchlistResponse {
  anime: Array<{
    id: number;
    title: { romaji: string; english: string | null; native: string };
    cover: string | null;
    description: string;
    genres: string[];
    isAdult: boolean;
    trailerId: string | null;
    score: number | null;
    format: string;
    inWatchlist: boolean;
    sequelId?: number | null;
    prequelId?: number | null;
    isSequel?: boolean;
  }>;
}

export async function seasonsAnime(
  season: string,
  year: number,
): Promise<SeasonsAnimeResponse> {
  return fetchApi<SeasonsAnimeResponse>(`/seasons/${season.toUpperCase()}/${year}/anime`);
}

export async function seasonsAnimeWithWatchlist(
  season: string,
  year: number,
): Promise<SeasonsAnimeWithWatchlistResponse> {
  return fetchApi<SeasonsAnimeWithWatchlistResponse>(
    `/seasons/${season.toUpperCase()}/${year}/anime`,
  );
}

export async function seasonsWatchlist(
  season: string,
  year: number,
): Promise<WatchlistResponse> {
  return fetchApi<WatchlistResponse>(`/seasons/${season.toUpperCase()}/${year}/watchlist`);
}
