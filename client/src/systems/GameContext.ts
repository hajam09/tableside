import { GameStore } from './GameStore';
import { SystemManager } from './SystemManager';
import { timeService } from './TimeService';

/** Shared scene context; unlike window globals, this remains a typed module boundary. */
export const gameContext = {
  systemManager: null as SystemManager | null,
  store: new GameStore(),
  time: timeService,
};
