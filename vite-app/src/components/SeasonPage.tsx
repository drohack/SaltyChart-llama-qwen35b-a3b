import { Link } from 'react-router-dom';
import { daysUntilSeason } from '../lib/utils';

interface SeasonPageProps {
  season: string;
  year: string;
}

export default function SeasonPage({ season, year }: SeasonPageProps) {
  const displaySeason = season.toUpperCase();
  const displayYear = parseInt(year, 10);
  const days = daysUntilSeason(displaySeason);

  const monthNames: Record<string, string> = {
    WINTER: 'January–March',
    SPRING: 'April–June',
    SUMMER: 'July–September',
    FALL: 'October–December',
  };

  return (
    <div>
      <div className="mb-4">
        <Link to="/" className="text-blue-600 hover:underline">
          ← Back to Home
        </Link>
      </div>
      <h1 className="text-2xl font-bold mb-2">
        {displaySeason} {displayYear}
      </h1>
      <p className="text-sm text-gray-500 mb-4">
        {monthNames[displaySeason] || 'Unknown season'} · {days} days until next
      </p>
      {/* SeasonPage will load the anime grid via the Home component's API */}
      <p className="text-gray-600">
        Loading anime for {displaySeason} {displayYear}...
      </p>
    </div>
  );
}
