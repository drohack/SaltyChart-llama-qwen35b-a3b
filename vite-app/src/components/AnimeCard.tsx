import { useAuth } from '../lib/auth-context';
import { fetchApi } from '../lib/api';

interface AnimeCardProps {
  anime: {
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
  };
  onOpenDetail: (anime: AnimeCardProps['anime']) => void;
  searchTerm: string;
}

export default function AnimeCard({
  anime,
  onOpenDetail,
  searchTerm,
}: AnimeCardProps) {
  const { user } = useAuth();
  const displayName = anime.title.english || anime.title.romaji || anime.title.native || 'Untitled';

  // Highlight matching text
  const highlightText = (text: string, query: string) => {
    if (!query) return text;
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="bg-yellow-200 text-inherit">{text.slice(idx, idx + query.length)}</mark>
        {text.slice(idx + query.length)}
      </>
    );
  };

  const handleCardClick = () => {
    onOpenDetail(anime);
  };

  const handleAdd = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    try {
      // Mark as watching — M4 will implement the actual API
      localStorage.setItem(
        `watchlist_${anime.id}`,
        JSON.stringify({ season: 'SPRING', year: 2025, watched: false }),
      );
    } catch {
      // Silently fail — M4 will have proper error handling
    }
  };

  return (
    <div
      onClick={handleCardClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleCardClick(); }}
      tabIndex={0}
      role="button"
      aria-label={`View details for ${displayName}`}
      className={`relative cursor-pointer rounded-lg overflow-hidden bg-white shadow hover:shadow-lg transition-shadow ${
        anime.inWatchlist ? 'ring-2 ring-green-500' : ''
      }`}
    >
      <div className="relative aspect-[3/4] bg-gray-100">
        {anime.cover ? (
          <img
            src={anime.cover}
            alt={displayName}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400">
            No cover
          </div>
        )}
        {anime.isAdult && (
          <span className="absolute top-1 right-1 bg-red-600 text-white text-xs px-1.5 py-0.5 rounded">
            18+
          </span>
        )}
        {anime.inWatchlist && (
          <span className="absolute top-1 left-1 bg-green-500 text-white text-xs px-1.5 py-0.5 rounded">
            In List
          </span>
        )}
        {user && (
          <button
            onClick={handleAdd}
            className="absolute bottom-1 left-1 bg-blue-600 text-white text-xs px-2 py-0.5 rounded opacity-80 hover:opacity-100"
            aria-label={`Add ${displayName} to watchlist`}
          >
            + Add
          </button>
        )}
      </div>
      <div className="p-2 text-sm">
        {highlightText(displayName, searchTerm)}
        <div className="flex gap-1 mt-1">
          {anime.genres.slice(0, 2).map((g) => (
            <span key={g} className="text-xs text-gray-500 bg-gray-100 rounded px-1">{g}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
