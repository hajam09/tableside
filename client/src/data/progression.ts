import { MAX_LEVEL } from '../constants/gameConstants';

/**
 * XP required to advance from `level` to `level + 1`.
 * `player.xp` is XP earned into the current level; on level-up, any excess carries forward.
 */
export function xpForLevel(level: number): number {
  return Math.round(100 * level ** 1.5);
}

export interface LevelProgress {
  xpIntoLevel: number;
  xpNeeded: number;
  ratio: number;
  isMaxLevel: boolean;
}

/** Progress within the current level; at MAX_LEVEL progress is complete and no XP remains. */
export function getLevelProgress(level: number, xp: number): LevelProgress {
  if (level >= MAX_LEVEL) {
    return { xpIntoLevel: 0, xpNeeded: 0, ratio: 1, isMaxLevel: true };
  }
  const xpNeeded = xpForLevel(level);
  const xpIntoLevel = Math.min(Math.max(0, xp), Math.max(0, xpNeeded));
  return {
    xpIntoLevel,
    xpNeeded,
    ratio: xpNeeded === 0 ? 1 : xpIntoLevel / xpNeeded,
    isMaxLevel: false,
  };
}

/** Cumulative XP required to reach the start of `level` from level 1. */
export function getTotalXpToReach(level: number): number {
  const targetLevel = Math.min(MAX_LEVEL, Math.max(1, Math.floor(level)));
  let total = 0;
  for (let currentLevel = 1; currentLevel < targetLevel; currentLevel += 1) {
    total += xpForLevel(currentLevel);
  }
  return total;
}

/** Converts cumulative XP earned since level 1 into a level, capped at MAX_LEVEL. */
export function getLevelFromTotalXp(totalXp: number): number {
  let remainingXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (level < MAX_LEVEL && remainingXp >= xpForLevel(level)) {
    remainingXp -= xpForLevel(level);
    level += 1;
  }
  return level;
}
