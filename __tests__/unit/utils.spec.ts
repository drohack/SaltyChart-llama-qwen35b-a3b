import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';

let utils: typeof import('@/lib/utils');

beforeEach(async () => {
  vi.resetModules();
  utils = await import('@/lib/utils');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('daysUntilSeason', () => {
  test('returns a number for any valid season', () => {
    for (const season of ['WINTER', 'SPRING', 'SUMMER', 'FALL']) {
      const result = utils.daysUntilSeason(season);
      expect(typeof result).toBe('number');
      expect(Number.isInteger(result)).toBe(true);
    }
  });

  test('returns same value for same season', () => {
    const result1 = utils.daysUntilSeason('SPRING');
    const result2 = utils.daysUntilSeason('SPRING');
    expect(result1).toBe(result2);
  });

  test('returns different values for different seasons', () => {
    const results = ['WINTER', 'SPRING', 'SUMMER', 'FALL'].map(utils.daysUntilSeason);
    // Not all should be identical
    expect(new Set(results).size).toBeGreaterThan(1);
  });
});

describe('matchesSearch', () => {
  test('returns true for exact match', () => {
    expect(utils.matchesSearch('Naruto', 'Naruto')).toBe(true);
  });

  test('returns true for partial match', () => {
    expect(utils.matchesSearch('Attack on Titan', 'Titan')).toBe(true);
  });

  test('returns true for fuzzy match (chars in order)', () => {
    expect(utils.matchesSearch('Naruto Shippuden', 'Nrt')).toBe(true);
    expect(utils.matchesSearch('Attack on Titan', 'AoT')).toBe(true);
  });

  test('returns false for no match', () => {
    expect(utils.matchesSearch('Naruto', 'Dragon')).toBe(false);
  });

  test('returns true for empty query', () => {
    expect(utils.matchesSearch('Naruto', '')).toBe(true);
    expect(utils.matchesSearch('', '')).toBe(true);
  });

  test('is case-insensitive', () => {
    expect(utils.matchesSearch('NARUTO', 'naruto')).toBe(true);
    expect(utils.matchesSearch('naruto', 'NARUTO')).toBe(true);
  });

  test('handles empty string gracefully', () => {
    expect(utils.matchesSearch('', 'test')).toBe(false);
    expect(utils.matchesSearch('test', '')).toBe(true);
  });
});
