import type { GameStore } from '../systems/GameStore';
import type { SystemManager } from '../systems/SystemManager';
import type { TimeService } from '../systems/TimeService';

declare global {
  interface Window {
    __game?: {
      store: GameStore;
      time: TimeService;
      systems: SystemManager;
    };
  }
}

export {};
