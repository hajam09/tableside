import type { Milliseconds } from '../types';

export enum GameEvents {
  GAME_READY = 'GAME_READY',
  GAME_PAUSED = 'GAME_PAUSED',
  GAME_RESUMED = 'GAME_RESUMED',
  TAB_RESUMED = 'TAB_RESUMED',
  COINS_CHANGED = 'COINS_CHANGED',
  GEMS_CHANGED = 'GEMS_CHANGED',
  XP_CHANGED = 'XP_CHANGED',
  LEVEL_UP = 'LEVEL_UP',
}

export interface GameEventPayloads {
  [GameEvents.GAME_READY]: undefined;
  [GameEvents.GAME_PAUSED]: undefined;
  [GameEvents.GAME_RESUMED]: undefined;
  [GameEvents.TAB_RESUMED]: { millisecondsAway: Milliseconds };
  [GameEvents.COINS_CHANGED]: { coins: number; delta: number };
  [GameEvents.GEMS_CHANGED]: { gems: number; delta: number };
  [GameEvents.XP_CHANGED]: { xp: number; delta: number };
  [GameEvents.LEVEL_UP]: { level: number; delta: number };
}
