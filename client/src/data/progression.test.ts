import { describe, expect, it } from 'vitest';
import { MAX_LEVEL } from '../constants/gameConstants';
import {
  getLevelFromTotalXp,
  getLevelProgress,
  getTotalXpToReach,
  xpForLevel,
} from './progression';

describe('progression helpers', () => {
  it('reports progress within a level and treats the cap as complete', () => {
    expect(getLevelProgress(1, 0)).toEqual({
      xpIntoLevel: 0,
      xpNeeded: xpForLevel(1),
      ratio: 0,
      isMaxLevel: false,
    });
    expect(getLevelProgress(1, 50).ratio).toBe(0.5);
    expect(getLevelProgress(1, xpForLevel(1) - 1)).toMatchObject({
      xpIntoLevel: xpForLevel(1) - 1,
      ratio: (xpForLevel(1) - 1) / xpForLevel(1),
    });
    expect(getLevelProgress(MAX_LEVEL, 0)).toEqual({
      xpIntoLevel: 0,
      xpNeeded: 0,
      ratio: 1,
      isMaxLevel: true,
    });
  });

  it('converts cumulative XP and levels consistently through the cap', () => {
    for (let level = 1; level <= MAX_LEVEL; level += 1) {
      if (level > 1) expect(getTotalXpToReach(level)).toBeGreaterThan(getTotalXpToReach(level - 1));
      expect(getLevelFromTotalXp(getTotalXpToReach(level))).toBe(level);
    }
    expect(getLevelFromTotalXp(getTotalXpToReach(MAX_LEVEL) + 1_000_000)).toBe(MAX_LEVEL);
  });
});
