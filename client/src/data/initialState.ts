import type { GameState } from '../types/gameState';

export const STARTING_COINS = 500;
export const STARTING_GEMS = 5;
export const STARTING_LEVEL = 1;
export const STARTING_XP = 0;
export const SAVE_VERSION = 1;

export function createInitialState(now: number): GameState {
  return {
    player: {
      coins: STARTING_COINS,
      gems: STARTING_GEMS,
      xp: STARTING_XP,
      level: STARTING_LEVEL,
    },
    meta: {
      createdAt: now,
      lastSavedAt: null,
      saveVersion: SAVE_VERSION,
    },
  };
}
