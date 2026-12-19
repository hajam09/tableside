export enum GameEvents {
  GAME_READY = 'GAME_READY',
  COINS_CHANGED = 'COINS_CHANGED',
  XP_CHANGED = 'XP_CHANGED',
  LEVEL_UP = 'LEVEL_UP',
}

export interface GameEventPayloads {
  [GameEvents.GAME_READY]: undefined;
  [GameEvents.COINS_CHANGED]: { coins: number };
  [GameEvents.XP_CHANGED]: { xp: number };
  [GameEvents.LEVEL_UP]: { level: number };
}
