import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import SeasonToolbar from '@/components/SeasonToolbar';

vi.mock('@/lib/api', () => ({
  seasonsCurrent: vi.fn(),
  seasonsList: vi.fn(),
}));

describe('SeasonToolbar', () => {
  let seasonsCurrent: ReturnType<typeof vi.fn>;
  const mockOnChange = vi.fn();

  beforeEach(() => {
    mockOnChange.mockClear();
    seasonsCurrent = vi.fn();
    // Re-import after mock setup
    const mod = vi.importActual('@/lib/api');
  });

  // Access the mocked function
  function getMockedCurrent() {
    return (vi.mocked(require('@/lib/api')).seasonsCurrent as ReturnType<typeof vi.fn>);
  }

  test('renders all four season buttons', () => {
    render(
      <SeasonToolbar season="SPRING" year={2025} onSeasonChange={mockOnChange} />,
    );
    expect(screen.getByLabelText('Select WINTER season')).toBeInTheDocument();
    expect(screen.getByLabelText('Select SPRING season')).toBeInTheDocument();
    expect(screen.getByLabelText('Select SUMMER season')).toBeInTheDocument();
    expect(screen.getByLabelText('Select FALL season')).toBeInTheDocument();
  });

  test('active season button has blue bg class', () => {
    render(
      <SeasonToolbar season="SUMMER" year={2025} onSeasonChange={mockOnChange} />,
    );
    const activeBtn = screen.getByLabelText('Select SUMMER season');
    expect(activeBtn).toHaveClass('bg-blue-600');
    expect(activeBtn).toHaveClass('text-white');
    expect(activeBtn).toHaveAttribute('aria-pressed', 'true');
  });

  test('inactive season button has gray bg class', () => {
    render(
      <SeasonToolbar season="SUMMER" year={2025} onSeasonChange={mockOnChange} />,
    );
    const inactiveBtn = screen.getByLabelText('Select WINTER season');
    expect(inactiveBtn).toHaveClass('bg-gray-200');
    expect(inactiveBtn).toHaveAttribute('aria-pressed', 'false');
  });

  test('clicking season button calls onSeasonChange', () => {
    render(
      <SeasonToolbar season="SPRING" year={2025} onSeasonChange={mockOnChange} />,
    );
    fireEvent.click(screen.getByLabelText('Select SUMMER season'));
    expect(mockOnChange).toHaveBeenCalledWith('SUMMER', 2025);
  });

  test('renders year select when multiple years provided', () => {
    render(
      <SeasonToolbar season="SPRING" year={2025} onSeasonChange={mockOnChange} availableYears={[2025, 2024, 2023]} />,
    );
    expect(screen.getByLabelText('Select year')).toBeInTheDocument();
  });

  test('selecting year calls onSeasonChange', () => {
    render(
      <SeasonToolbar season="SPRING" year={2025} onSeasonChange={mockOnChange} availableYears={[2025, 2024]} />,
    );
    const select = screen.getByLabelText('Select year');
    fireEvent.change(select, { target: { value: '2024' } });
    expect(mockOnChange).toHaveBeenCalledWith('SPRING', 2024);
  });

  test('does not render year select when single year', () => {
    render(
      <SeasonToolbar season="SPRING" year={2025} onSeasonChange={mockOnChange} availableYears={[2025]} />,
    );
    expect(screen.queryByLabelText('Select year')).not.toBeInTheDocument();
  });

  test('loads current season on mount when season and year are empty', async () => {
    const { seasonsCurrent: sc } = await import('@/lib/api');
    (sc as any).mockResolvedValueOnce({
      season: 'FALL',
      year: 2026,
    });

    render(
      <SeasonToolbar season="" year={0} onSeasonChange={mockOnChange} />,
    );

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith('FALL', 2026);
    });
  });

  test('does not load default when season is already set', async () => {
    const { seasonsCurrent: sc } = await import('@/lib/api');
    (sc as any).mockResolvedValueOnce({
      season: 'FALL',
      year: 2026,
    });

    render(
      <SeasonToolbar season="SPRING" year={2025} onSeasonChange={mockOnChange} />,
    );

    await new Promise((r) => setTimeout(r, 50));
    expect(mockOnChange).not.toHaveBeenCalled();
  });

  test('displays current year in year select by default when no availableYears', () => {
    const currentYear = new Date().getFullYear();
    render(
      <SeasonToolbar season="SPRING" year={currentYear} onSeasonChange={mockOnChange} />,
    );
    const select = screen.getByLabelText('Select year');
    expect(select).toHaveValue(String(currentYear));
  });
});
