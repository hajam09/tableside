import { describe, expect, it } from 'vitest';
import { formatCoins, formatDuration } from './format';

describe('format helpers', () => {
  it.each([
    [30_000, '30s'],
    [45_500, '46s'],
    [60_000, '1m'],
    [300_000, '5m'],
    [5_400_000, '1h 30m'],
    [14_400_000, '4h'],
    [0, '0s'],
  ])('formats %i milliseconds as %s', (milliseconds, expected) => {
    expect(formatDuration(milliseconds)).toBe(expected);
  });

  it.each([
    [0, '0'],
    [999, '999'],
    [1_100, '1,100'],
    [1_234_567, '1,234,567'],
  ])('formats %i coins as %s', (coins, expected) => {
    expect(formatCoins(coins)).toBe(expected);
  });
});
