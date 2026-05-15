import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import AnimeCard from '@/components/AnimeCard';

const mockAnime = {
  id: 1,
  title: { romaji: 'Test Anime', english: 'Test Anime EN', native: 'テスト' },
  cover: 'https://cover.jpg',
  description: 'A test anime',
  genres: ['Action', 'Adventure'],
  isAdult: false,
  trailerId: null,
  score: 85,
  format: 'TV',
  inWatchlist: false,
};

const mockAnimeInList = { ...mockAnime, inWatchlist: true };

// Mock auth context to provide user
vi.mock('@/lib/auth-context', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => ({ user: 'test_user', token: 'test_token', login: vi.fn(), logout: vi.fn() }),
}));

describe('AnimeCard', () => {
  test('renders anime title', () => {
    render(<AnimeCard anime={mockAnime} onOpenDetail={vi.fn()} searchTerm="" />);
    expect(screen.getByText('Test Anime EN')).toBeInTheDocument();
  });

  test('uses romaji title when english is null', () => {
    const anime = { ...mockAnime, title: { romaji: 'Romaji Only', english: null, native: 'ロマージ' } };
    render(<AnimeCard anime={anime} onOpenDetail={vi.fn()} searchTerm="" />);
    expect(screen.getByText('Romaji Only')).toBeInTheDocument();
  });

  test('uses native title as last fallback', () => {
    const anime = { ...mockAnime, title: { romaji: null as any, english: null, native: 'ネイティブ' } };
    render(<AnimeCard anime={anime} onOpenDetail={vi.fn()} searchTerm="" />);
    expect(screen.getByText('ネイティブ')).toBeInTheDocument();
  });

  test('renders cover image when available', () => {
    render(<AnimeCard anime={mockAnime} onOpenDetail={vi.fn()} searchTerm="" />);
    expect(screen.getByAltText('Test Anime EN')).toHaveAttribute('src', 'https://cover.jpg');
  });

  test('renders placeholder when no cover', () => {
    const anime = { ...mockAnime, cover: null };
    render(<AnimeCard anime={anime} onOpenDetail={vi.fn()} searchTerm="" />);
    expect(screen.getByText('No cover')).toBeInTheDocument();
  });

  test('renders 18+ badge for adult anime', () => {
    const anime = { ...mockAnime, isAdult: true };
    render(<AnimeCard anime={anime} onOpenDetail={vi.fn()} searchTerm="" />);
    expect(screen.getByText('18+')).toBeInTheDocument();
  });

  test('does not render 18+ badge for non-adult', () => {
    render(<AnimeCard anime={mockAnime} onOpenDetail={vi.fn()} searchTerm="" />);
    expect(screen.queryByText('18+')).not.toBeInTheDocument();
  });

  test('renders In List badge when in watchlist', () => {
    render(<AnimeCard anime={mockAnimeInList} onOpenDetail={vi.fn()} searchTerm="" />);
    expect(screen.getByText('In List')).toBeInTheDocument();
  });

  test('does not render In List badge when not in watchlist', () => {
    render(<AnimeCard anime={mockAnime} onOpenDetail={vi.fn()} searchTerm="" />);
    expect(screen.queryByText('In List')).not.toBeInTheDocument();
  });

  test('open detail calls onOpenDetail callback on Enter', () => {
    const onOpenDetail = vi.fn();
    render(<AnimeCard anime={mockAnime} onOpenDetail={onOpenDetail} searchTerm="" />);
    const card = screen.getByLabelText('View details for Test Anime EN');
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(onOpenDetail).toHaveBeenCalledWith(mockAnime);
  });

  test('highlights search term in title', () => {
    render(<AnimeCard anime={mockAnime} onOpenDetail={vi.fn()} searchTerm="est" />);
    const card = screen.getByLabelText('View details for Test Anime EN');
    const mark = card.querySelector('mark');
    expect(mark).toBeInTheDocument();
    expect(mark!).toHaveTextContent('est');
  });

  test('does not highlight when search is empty', () => {
    render(<AnimeCard anime={mockAnime} onOpenDetail={vi.fn()} searchTerm="" />);
    const card = screen.getByLabelText('View details for Test Anime EN');
    expect(card.querySelector('mark')).not.toBeInTheDocument();
  });

  test('renders genres (up to 2)', () => {
    render(<AnimeCard anime={mockAnime} onOpenDetail={vi.fn()} searchTerm="" />);
    expect(screen.getByText('Action')).toBeInTheDocument();
    expect(screen.getByText('Adventure')).toBeInTheDocument();
  });

  test('renders aria-label on card', () => {
    render(<AnimeCard anime={mockAnime} onOpenDetail={vi.fn()} searchTerm="" />);
    const card = screen.getByLabelText('View details for Test Anime EN');
    expect(card).toHaveAttribute('aria-label', 'View details for Test Anime EN');
  });

  test('applies ring class when in watchlist', () => {
    render(<AnimeCard anime={mockAnimeInList} onOpenDetail={vi.fn()} searchTerm="" />);
    const card = screen.getByLabelText('View details for Test Anime EN');
    expect(card).toHaveClass('ring-2');
    expect(card).toHaveClass('ring-green-500');
  });

  test('does not apply ring class when not in watchlist', () => {
    render(<AnimeCard anime={mockAnime} onOpenDetail={vi.fn()} searchTerm="" />);
    const card = screen.getByLabelText('View details for Test Anime EN');
    expect(card).not.toHaveClass('ring-2');
    expect(card).not.toHaveClass('ring-green-500');
  });
});
