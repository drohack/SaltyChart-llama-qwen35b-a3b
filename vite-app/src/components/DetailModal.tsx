import { useSettings } from '../lib/settings-context';

interface DetailModalProps {
  anime: DetailModalProps['anime'] | null;
  onClose: () => void;
}

interface DetailData {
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
  isSequel?: boolean;
}

export default function DetailModal({ anime, onClose }: DetailModalProps) {
  const { settings } = useSettings();
  if (!anime) return null;

  const displayTitle = (() => {
    switch (settings.titleLanguage) {
      case 'en': return anime.title.english || anime.title.romaji;
      case 'native': return anime.title.native;
      case 'romaji':
      default: return anime.title.romaji;
    }
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Details for ${displayTitle || 'Untitled'}`}
    >
      <div
        className="bg-white rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cover header */}
        <div className="relative h-48 bg-gray-100">
          {anime.cover ? (
            <img
              src={anime.cover}
              alt=""
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-gray-400">
              No cover
            </div>
          )}
          <button
            onClick={onClose}
            className="absolute top-2 right-2 bg-black bg-opacity-50 text-white w-8 h-8 rounded-full flex items-center justify-center hover:bg-opacity-70"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          <h2 className="text-xl font-bold mb-1">
            {displayTitle || 'Untitled'}
          </h2>
          {settings.titleLanguage !== 'romaji' && (
            <p className="text-sm text-gray-500 italic mb-2">
              {anime.title.romaji}
            </p>
          )}

          {/* Score & format */}
          <div className="flex gap-2 mb-3 text-sm">
            {anime.score && (
              <span>Score: {anime.score}</span>
            )}
            {anime.format && (
              <span className="bg-gray-100 rounded px-1">{anime.format}</span>
            )}
            {anime.isAdult && (
              <span className="text-red-600">18+</span>
            )}
          </div>

          {/* Genres */}
          {anime.genres.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-3">
              {anime.genres.map((g) => (
                <span key={g} className="text-xs bg-blue-50 text-blue-700 rounded px-2 py-0.5">
                  {g}
                </span>
              ))}
            </div>
          )}

          {/* Description */}
          {anime.description && (
            <p className="text-sm text-gray-700 mb-3 whitespace-pre-line">
              {anime.description}
            </p>
          )}

          {/* Trailer */}
          {anime.trailerId && (
            <div className="mb-3">
              <iframe
                width="100%"
                height="200"
                src={`https://www.youtube.com/embed/${anime.trailerId}`}
                title={`${displayTitle || 'Anime'} trailer`}
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {/* Sequel badge */}
          {anime.isSequel && (
            <div className="text-sm text-gray-600">
              <span className="font-medium">Related:</span>{' '}
              <span className="text-blue-600">Sequel / Prequel / Side Story</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
