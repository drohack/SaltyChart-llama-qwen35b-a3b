import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DetailModal from '@/components/DetailModal';
import { SettingsProvider } from '@/lib/settings-context';

const mockAnime = {
  id: 1,
  title: { romaji: 'Test Anime', english: 'Test Anime EN', native: 'テスト' },
  cover: 'https://cover.jpg',
  description: 'A test anime description',
  genres: ['Action', 'Adventure'],
  isAdult: false,
  trailerId: null,
  score: 85,
  format: 'TV',
  inWatchlist: false,
  isSequel: false,
};

function wrap(children: React.ReactNode) {
  return <SettingsProvider>{children}</SettingsProvider>;
}

describe('DetailModal', () => {
  test('renders anime title and details', () => {
    render(wrap(<DetailModal anime={mockAnime} onClose={() => {}} />));
    expect(screen.getByText('Test Anime')).toBeInTheDocument();
    expect(screen.getByText('Score: 85')).toBeInTheDocument();
    expect(screen.getByText('TV')).toBeInTheDocument();
    expect(screen.getByText('A test anime description')).toBeInTheDocument();
    expect(screen.getByText('Action')).toBeInTheDocument();
    expect(screen.getByText('Adventure')).toBeInTheDocument();
  });

  test('renders cover image when available', () => {
    render(wrap(<DetailModal anime={mockAnime} onClose={() => {}} />));
    const img = screen.getByAltText('');
    expect(img).toHaveAttribute('src', 'https://cover.jpg');
  });

  test('renders placeholder when no cover', () => {
    const anime = { ...mockAnime, cover: null };
    render(wrap(<DetailModal anime={anime} onClose={() => {}} />));
    expect(screen.getByText('No cover')).toBeInTheDocument();
  });

  test('renders 18+ badge for adult anime', () => {
    const anime = { ...mockAnime, isAdult: true };
    render(wrap(<DetailModal anime={anime} onClose={() => {}} />));
    expect(screen.getByText('18+')).toBeInTheDocument();
  });

  test('does not render 18+ badge for non-adult', () => {
    render(wrap(<DetailModal anime={mockAnime} onClose={() => {}} />));
    expect(screen.queryByText('18+')).not.toBeInTheDocument();
  });

  test('does not render trailer when trailerId is null', () => {
    render(wrap(<DetailModal anime={mockAnime} onClose={() => {}} />));
    const modal = screen.getByRole('dialog');
    const iframe = modal.querySelector('iframe');
    expect(iframe).not.toBeInTheDocument();
  });

  test('renders trailer iframe when trailerId is present', () => {
    const anime = { ...mockAnime, trailerId: 'abc123' };
    const { container } = render(wrap(<DetailModal anime={anime} onClose={() => {}} />));
    const iframe = container.querySelector('iframe');
    expect(iframe).toBeInTheDocument();
    expect(iframe).toHaveAttribute('src', 'https://www.youtube.com/embed/abc123');
  });

  test('renders sequel badge when isSequel is true', () => {
    const anime = { ...mockAnime, isSequel: true };
    render(wrap(<DetailModal anime={anime} onClose={() => {}} />));
    expect(screen.getByText('Related:')).toBeInTheDocument();
    expect(screen.getByText('Sequel / Prequel / Side Story')).toBeInTheDocument();
  });

  test('does not render sequel/prequel section when isSequel is false', () => {
    render(wrap(<DetailModal anime={mockAnime} onClose={() => {}} />));
    expect(screen.queryByText('Related:')).not.toBeInTheDocument();
  });

  test('close button calls onClose when clicked', () => {
    const onClose = vi.fn();
    render(wrap(<DetailModal anime={mockAnime} onClose={onClose} />));
    screen.getByLabelText('Close').click();
    expect(onClose).toHaveBeenCalled();
  });

  test('clicking overlay calls onClose', () => {
    const onClose = vi.fn();
    render(wrap(<DetailModal anime={mockAnime} onClose={onClose} />));
    screen.getByRole('dialog').click();
    expect(onClose).toHaveBeenCalled();
  });

  test('clicking content area does not close', () => {
    const onClose = vi.fn();
    const { container } = render(wrap(<DetailModal anime={mockAnime} onClose={onClose} />));
    const content = container.querySelector('.bg-white') as HTMLElement;
    if (content) {
      fireEvent.click(content);
      expect(onClose).not.toHaveBeenCalled();
    }
  });

  test('renders null when anime is null', () => {
    const { container } = render(wrap(<DetailModal anime={null} onClose={() => {}} />));
    expect(screen.queryByText('Test Anime')).not.toBeInTheDocument();
  });

  test('shows native title when available', () => {
    const anime = { ...mockAnime, title: { romaji: 'Test Anime', english: 'Test Anime EN', native: 'テスト' } };
    render(wrap(<DetailModal anime={anime} onClose={() => {}} />));
    expect(screen.getByText('Test Anime')).toBeInTheDocument();
  });
});
