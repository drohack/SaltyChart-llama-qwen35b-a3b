/** Days until a season starts from today. */
export function daysUntilSeason(season: string): number {
  const now = new Date();
  const month = now.getMonth();

  // Season start months (0-indexed)
  const seasonStarts: Record<string, number> = {
    WINTER: 0,
    SPRING: 2,
    SUMMER: 5,
    FALL: 8,
  };

  const startMonth = seasonStarts[season] ?? 0;
  let targetYear = now.getFullYear();

  // If current month is past the start month, next occurrence is next year
  if (month >= startMonth + 3) {
    targetYear += 1;
  }

  const diffMonths = (targetYear - now.getFullYear()) * 12 + (startMonth - month);
  return diffMonths * 30; // approximate
}

/** Check if a string matches a query (case-insensitive fuzzy). */
export function matchesSearch(text: string, query: string): boolean {
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  if (!q) return true;
  if (t.includes(q)) return true;

  // Fuzzy: check if query chars appear in order in text
  let qi = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) qi++;
  }
  return qi === q.length;
}
