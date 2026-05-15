import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act, within } from '@testing-library/react';
import Home from '@/pages/Home';

const mockAnimeList: any[] = [
  {
    id: 1,
    title: { romaji: 'Anime A', english: 'Anime A EN', native: 'アニメA' },
    cover: 'https://cover-a.jpg',
    description: 'Description A',
    genres: ['Action'],
    isAdult: false,
    trailerId: null,
    score: 80,
    format: 'TV',
    inWatchlist: false,
    isSequel: false,
  },
  {
    id: 2,
    title: { romaji: 'Anime B', english: 'Anime B EN', native: 'アニメB' },
    cover: 'https://cover-b.jpg',
    description: 'Description B',
    genres: ['Comedy', 'Slice of Life'],
    isAdult: false,
    trailerId: null,
    score: 70,
    format: 'TV',
    inWatchlist: true,
    isSequel: false,
  },
];

const mockSeasonsListData = { seasons: [{ season: 'SPRING', year: 2025 }, { season: 'SUMMER', year: 2024 }] as const };

const apiMocks = {
  seasonsAnimeWithWatchlist: vi.fn(),
  seasonsCurrent: vi.fn(),
  seasonsList: vi.fn(),
};

vi.mock('@/lib/api', () => ({
  seasonsAnimeWithWatchlist: (...args: any[]) => apiMocks.seasonsAnimeWithWatchlist(...args),
  seasonsCurrent: (...args: any[]) => apiMocks.seasonsCurrent(...args),
  seasonsList: (...args: any[]) => apiMocks.seasonsList(...args),
}));

vi.mock('@/lib/utils', () => ({
  matchesSearch: (text: string, query: string) => text.toLowerCase().includes(query.toLowerCase()),
  daysUntilSeason: () => 30,
}));

vi.mock('@/lib/auth-context', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => ({ user: null, token: '', login: vi.fn(), logout: vi.fn() }),
}));

vi.mock('@/lib/settings-context', () => ({
  SettingsProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useSettings: () => ({
    settings: { theme: 'light' as const, titleLanguage: 'romaji' as const, autoplay: false, hideFromCompare: false, hideAdult: false, hideSequels: false, hideInList: false },
    updateSettings: vi.fn(),
  }),
}));

describe('Home', () => {
  beforeEach(() => {
    apiMocks.seasonsList.mockResolvedValue(mockSeasonsListData);
    apiMocks.seasonsCurrent.mockResolvedValue({ season: 'SPRING', year: 2025 });
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: [] });
    });
    localStorage.clear();
  });

  afterEach(() => {
    apiMocks.seasonsAnimeWithWatchlist.mockClear();
    apiMocks.seasonsList.mockClear();
    apiMocks.seasonsCurrent.mockClear();
    apiMocks.seasonsAnimeWithWatchlist.mockReset();
    apiMocks.seasonsList.mockReset();
    apiMocks.seasonsCurrent.mockReset();
    localStorage.clear();
  });

  test('renders loading state initially', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: [] });
    });

    render(<Home />);
    expect(screen.getByText('Loading...')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('No anime found for this season.')).toBeInTheDocument();
    });
  });

  test('renders anime cards when loaded', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: mockAnimeList });
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByText('Anime A EN')).toBeInTheDocument();
    });
  });

  test('renders header with app name', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: mockAnimeList });
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByText('SaltyChart')).toBeInTheDocument();
    });
  });

  test('renders search input', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: mockAnimeList });
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByLabelText('Search anime')).toBeInTheDocument();
    });
  });

  test('renders filter checkboxes', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: mockAnimeList });
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByText('Hide 18+')).toBeInTheDocument();
      expect(screen.getByText('Hide sequels')).toBeInTheDocument();
      expect(screen.getByText('Hide in my list')).toBeInTheDocument();
    });
  });

  test('hides in-list anime when hideInList filter is active', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: mockAnimeList });
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByText('Anime A EN')).toBeInTheDocument();
    });

    const hideListCheckbox = screen.getByRole('checkbox', { name: /hide in my list/i });
    await act(async () => {
      fireEvent.click(hideListCheckbox);
    });

    await waitFor(() => {
      expect(screen.queryByText('Anime B EN')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Anime A EN')).toBeInTheDocument();
  });

  test('filters anime by search term', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: mockAnimeList });
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByText('Anime A EN')).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText('Search anime');
    await act(async () => {
      fireEvent.input(searchInput, { target: { value: 'Anime B' } });
    });

    await waitFor(() => {
      expect(screen.queryByText('Anime A EN')).not.toBeInTheDocument();
    });
    const card = screen.getByLabelText('View details for Anime B EN');
    expect(within(card).getByText(/Anime B/)).toBeInTheDocument();
  });

  test('shows empty state when no anime loaded', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: [] });
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByText('No anime found for this season.')).toBeInTheDocument();
    });
  });

  test('shows empty state when all filtered out', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: mockAnimeList });
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByText('Anime A EN')).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText('Search anime');
    await act(async () => {
      fireEvent.input(searchInput, { target: { value: 'nonexistent' } });
    });

    await waitFor(() => {
      expect(screen.getByText('No anime match your filters.')).toBeInTheDocument();
    });
  });

  test('renders detail modal when an anime card is clicked', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: mockAnimeList });
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByText('Anime A EN')).toBeInTheDocument();
    });

    const card = screen.getByLabelText('View details for Anime A EN');
    await act(async () => {
      fireEvent.click(card);
    });

    expect(screen.getByText('Anime A')).toBeInTheDocument();
  });

  test('renders error message on API failure', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      throw new Error('API Error');
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByText('API Error')).toBeInTheDocument();
    });
  });

  test('displays season info in header', async () => {
    apiMocks.seasonsAnimeWithWatchlist.mockImplementation(() => {
      return Promise.resolve({ anime: mockAnimeList });
    });

    render(<Home />);

    await waitFor(() => {
      expect(screen.getByText(/SPRING.*2025/)).toBeInTheDocument();
    });
  });
});
