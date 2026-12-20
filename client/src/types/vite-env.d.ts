import type { GameStore } from '../systems/GameStore';
import type { SystemManager } from '../systems/SystemManager';
import type { TimeService } from '../systems/TimeService';
import type { RecipeDefinition } from './recipes';
import type { RecipeId } from '../data/recipes';
import type { ObjectDefinition, ObjectDefId } from '../data/objects';

declare global {
  interface Window {
    __game?: {
      store: GameStore;
      time: TimeService;
      systems: SystemManager;
      recipes: {
        all: ReadonlyArray<RecipeDefinition>;
        get: (id: RecipeId) => Readonly<RecipeDefinition>;
        print: () => void;
      };
      objects: {
        all: ReadonlyArray<ObjectDefinition>;
        get: (id: ObjectDefId) => ObjectDefinition;
        print: () => void;
      };
    };
  }
}

export {};
