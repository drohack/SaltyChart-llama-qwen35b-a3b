import { useEffect } from 'react';
import { seasonsCurrent, seasonsList } from '../lib/api';

interface SeasonToolbarProps {
  season: string;
  year: number;
  onSeasonChange: (season: string, year: number) => void;
  availableYears?: number[];
}

const SEASONS = ['WINTER', 'SPRING', 'SUMMER', 'FALL'];

export default function SeasonToolbar({
  season,
  year,
  onSeasonChange,
  availableYears,
}: SeasonToolbarProps) {
  // Load default season on mount if caller hasn't set one
  useEffect(() => {
    if (season || year) return;

    async function load() {
      try {
        const current = await seasonsCurrent();
        onSeasonChange(current.season, current.year);
      } catch {
        const month = new Date().getMonth();
        const defaultSeason =
          month >= 2 && month <= 4 ? 'SPRING'
          : month >= 5 && month <= 7 ? 'SUMMER'
          : month >= 8 && month <= 10 ? 'FALL'
          : 'WINTER';
        onSeasonChange(defaultSeason, new Date().getFullYear());
      }
    }
    load();
  }, []);

  const handleSeason = (s: string) => {
    onSeasonChange(s, year || new Date().getFullYear());
  };

  const handleYear = (y: number) => {
    onSeasonChange(season, y);
  };

  // Build year options from availableYears prop, or derive from current year range
  const years = availableYears && availableYears.length > 0
    ? availableYears
    : [year, year - 1, year - 2, year - 3, year - 4].filter((y) => y > 0);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {SEASONS.map((s) => (
        <button
          key={s}
          onClick={() => handleSeason(s)}
          className={`px-3 py-1.5 text-sm rounded ${
            season === s
              ? 'bg-blue-600 text-white font-bold'
              : 'bg-gray-200 hover:bg-gray-300'
          }`}
          aria-label={`Select ${s} season`}
          aria-pressed={season === s}
        >
          {s}
        </button>
      ))}
      {years.length > 1 && (
        <select
          value={year || ''}
          onChange={(e) => handleYear(parseInt(e.target.value, 10))}
          className="px-3 py-1.5 text-sm rounded bg-gray-200"
          aria-label="Select year"
        >
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      )}
    </div>
  );
}
