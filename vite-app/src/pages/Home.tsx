import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../lib/auth-context';
import { useSettings } from '../lib/settings-context';
import { matchesSearch, daysUntilSeason } from '../lib/utils';
import { seasonsAnime, seasonsCurrent, seasonsList, seasonsAnimeWithWatchlist } from '../lib/api';
import AnimeCard from '../components/AnimeCard';
import SeasonToolbar from '../components/SeasonToolbar';
import DetailModal from '../components/DetailModal';

interface AnimeData {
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
  isSequel: boolean;
}

export default function Home() {
  const { user } = useAuth();
  const { settings, updateSettings } = useSettings();

  const [season, setSeason] = useState('');
  const [year, setYear] = useState(0);
  const [anime, setAnime] = useState<AnimeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [hideAdult, setHideAdult] = useState(settings.hideAdult || false);
  const [hideSequels, setHideSequels] = useState(settings.hideSequels || false);
  const [hideInList, setHideInList] = useState(settings.hideInList || false);
  const [availableYears, setAvailableYears] = useState<number[]>([]);
  const [selectedAnime, setSelectedAnime] = useState<AnimeData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Track if this effect run is from initial mount
  const isMounted = useRef(true);

  // Load seasons list on mount
  useEffect(() => {
    async function loadYears() {
      try {
        const list = await seasonsList();
        const uniqueYears = Array.from(new Set(
          list.seasons.map((s: { year: number }) => s.year),
        )).sort((a, b) => b - a);
        setAvailableYears(uniqueYears.slice(0, 10));
      } catch {
        setAvailableYears([new Date().getFullYear()]);
      }
    }
    loadYears();
  }, []);

  // Restore last viewed season from localStorage
  useEffect(() => {
    isMounted.current = true;
    try {
      const saved = localStorage.getItem('lastSeason');
      if (saved) {
        const parsed = JSON.parse(saved);
        setSeason(parsed.season);
        setYear(parsed.year);
      } else {
        // Default to current season
        const current = new Date();
        const month = current.getMonth();
        const defaultSeason =
          month >= 2 && month <= 4 ? 'SPRING'
          : month >= 5 && month <= 7 ? 'SUMMER'
          : month >= 8 && month <= 10 ? 'FALL'
          : 'WINTER';
        setSeason(defaultSeason);
        setYear(current.getFullYear());
      }
    } catch {
      setSeason('WINTER');
      setYear(new Date().getFullYear());
    }
  }, []);

  // Load anime data when season/year changes
  useEffect(() => {
    if (!season || !year) return;

    async function loadAnime() {
      setLoading(true);
      setError(null);
      try {
        const res = await seasonsAnimeWithWatchlist(season, year);
        setAnime(res.anime);
      } catch (err: any) {
        setError(err.message || 'Failed to load anime');
        setAnime([]);
      } finally {
        setLoading(false);
      }
    }
    loadAnime();
  }, [season, year]);

  // Persist last viewed season to localStorage when user changes it
  const prevSeason = useRef(season);
  const prevYear = useRef(year);
  useEffect(() => {
    if (!isMounted.current) return;
    if (prevSeason.current !== season || prevYear.current !== year) {
      if (user) {
        localStorage.setItem('lastSeason', JSON.stringify({ season, year }));
      }
      prevSeason.current = season;
      prevYear.current = year;
    }
  }, [season, year, user]);

  const handleSeasonChange = useCallback((newSeason: string, newYear: number) => {
    setSeason(newSeason);
    setYear(newYear);
  }, []);

  const handleOpenDetail = useCallback((a: AnimeData) => {
    setSelectedAnime(a);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setSelectedAnime(null);
  }, []);

  // Apply filters
  const filtered = anime.filter((a) => {
    if (hideAdult && a.isAdult) return false;
    if (hideSequels && a.isSequel) return false;
    if (hideInList && a.inWatchlist) return false;
    if (search && !matchesSearch(a.title.english || a.title.romaji || a.title.native, search)) return false;
    return true;
  });

  const daysUntilNext = daysUntilSeason(
    ['WINTER', 'SPRING', 'SUMMER', 'FALL'].includes(season) ? season.toUpperCase() : 'SPRING',
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold">SaltyChart</h1>
          <div className="text-sm text-gray-500">
            {season} {year} · {daysUntilNext > 0 ? `${daysUntilNext} days until next season` : ''}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-4">
        {/* Toolbar — handles season/year selection, passes up */}
        <div className="mb-4">
          <SeasonToolbar
            season={season}
            year={year}
            onSeasonChange={handleSeasonChange}
            availableYears={availableYears}
          />
        </div>

        {/* Search + Filters */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <input
            type="text"
            placeholder="Search anime..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-0 px-3 py-1.5 text-sm border rounded"
            aria-label="Search anime"
          />
          <label className="flex items-center gap-1 text-sm">
            <input
              type="checkbox"
              checked={hideAdult}
              onChange={(e) => {
                setHideAdult(e.target.checked);
                updateSettings({ hideAdult: e.target.checked });
              }}
            />
            Hide 18+
          </label>
          <label className="flex items-center gap-1 text-sm">
            <input
              type="checkbox"
              checked={hideSequels}
              onChange={(e) => {
                setHideSequels(e.target.checked);
                updateSettings({ hideSequels: e.target.checked });
              }}
            />
            Hide sequels
          </label>
          <label className="flex items-center gap-1 text-sm">
            <input
              type="checkbox"
              checked={hideInList}
              onChange={(e) => {
                setHideInList(e.target.checked);
                updateSettings({ hideInList: e.target.checked });
              }}
            />
            Hide in my list
          </label>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-700 rounded">
            {error}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-12 text-gray-500">
            Loading...
          </div>
        )}

        {/* Grid */}
        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
            {filtered.map((a) => (
              <AnimeCard
                key={a.id}
                anime={a}
                onOpenDetail={handleOpenDetail}
                searchTerm={search}
              />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!loading && filtered.length === 0 && anime.length === 0 && !error && (
          <div className="text-center py-12 text-gray-500">
            No anime found for this season.
          </div>
        )}
        {!loading && filtered.length === 0 && anime.length > 0 && (
          <div className="text-center py-12 text-gray-500">
            No anime match your filters.
          </div>
        )}
      </main>

      {/* Detail Modal */}
      {selectedAnime && (
        <DetailModal anime={selectedAnime} onClose={handleCloseDetail} />
      )}
    </div>
  );
}
