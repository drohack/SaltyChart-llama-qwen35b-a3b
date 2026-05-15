import { useState, useEffect } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import { seasonsAnime } from '../lib/api';
import AnimeCard from '../components/AnimeCard';

interface AnimeEntry {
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

export default function SeasonPage() {
  const params = useParams<{ season: string; year: string }>();
  const season = params.season;
  const year = params.year;

  if (!season || !year) {
    return <Navigate to="/" replace />;
  }

  const displaySeason = season.toUpperCase();
  const displayYear = parseInt(year, 10);
  const [anime, setAnime] = useState<AnimeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const monthNames: Record<string, string> = {
    WINTER: 'January–March',
    SPRING: 'April–June',
    SUMMER: 'July–September',
    FALL: 'October–December',
  };

  // Load anime data when season/year is set
  useEffect(() => {
    async function loadAnime() {
      setLoading(true);
      setError(null);
      try {
        const res = await seasonsAnime(displaySeason, displayYear);
        setAnime(res.anime);
      } catch (err: any) {
        setError(err.message || 'Failed to load anime');
        setAnime([]);
      } finally {
        setLoading(false);
      }
    }
    loadAnime();
  }, [displaySeason, displayYear]);

  // Simple fuzzy search filter
  const filtered = anime.filter((a) => {
    if (!search) return true;
    const text = (a.title.english || a.title.romaji || a.title.native).toLowerCase();
    const query = search.toLowerCase();
    if (text.includes(query)) return true;
    // Fuzzy match
    let qi = 0;
    for (let ti = 0; ti < text.length && qi < query.length; ti++) {
      if (text[ti] === query[qi]) qi++;
    }
    return qi === query.length;
  });

  const handleOpenDetail = (a: AnimeEntry) => {
    // Navigate to home with detail modal — SeasonPage doesn't have its own modal
    // For simplicity, we just show a simple alert; M3 will add a detail modal here
    window.location.href = `/#/detail/${a.id}`;
  };

  const daysUntilSeasonStart = () => {
    const now = new Date();
    const month = now.getMonth();
    const seasonStarts: Record<string, number> = {
      WINTER: 0, SPRING: 2, SUMMER: 5, FALL: 8,
    };
    const startMonth = seasonStarts[displaySeason] ?? 0;
    let targetYear = now.getFullYear();
    if (month >= startMonth + 3) targetYear += 1;
    const diffMonths = (targetYear - now.getFullYear()) * 12 + (startMonth - month);
    return diffMonths * 30;
  };

  const days = daysUntilSeasonStart();

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold">SaltyChart</h1>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-4">
        <div className="mb-4">
          <Link to="/" className="text-blue-600 hover:underline">
            ← Back to Home
          </Link>
        </div>

        <h1 className="text-2xl font-bold mb-2">
          {displaySeason} {displayYear}
        </h1>
        <p className="text-sm text-gray-500 mb-4">
          {monthNames[displaySeason] || 'Unknown season'} · {days > 0 ? `${days} days until next season` : ''}
        </p>

        {/* Search */}
        <div className="mb-4">
          <input
            type="text"
            placeholder="Search anime..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3 py-1.5 text-sm border rounded"
            aria-label="Search anime"
          />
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
            No anime match your search.
          </div>
        )}
      </main>
    </div>
  );
}
