import type { GameStore } from '../systems/GameStore';
import type { SystemManager } from '../systems/SystemManager';
import type { TimeService } from '../systems/TimeService';
import type { RecipeDefinition } from './recipes';
import type { RecipeId } from '../data/recipes';
import type { ObjectDefinition, ObjectDefId } from '../data/objects';
import type { LevelProgress } from '../data/progression';
import type { PlayerStats } from './gameState';
import type { GameStateValidationResult } from '../systems/stateValidation';
import type { CookingJob, JobProgress, StartCookingResult } from './cooking';
import type { CollectBatchResult, DishStock } from './dishes';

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
      player: {
        readonly stats: Readonly<PlayerStats>;
        readonly progress: LevelProgress;
        readonly inventory: Readonly<Partial<Record<ObjectDefId, number>>>;
        validate: () => GameStateValidationResult;
      };
      cooking: {
        start: (stationObjectId: string, recipeId: RecipeId) => StartCookingResult;
        jobs: () => ReadonlyArray<CookingJob>;
        progress: (jobId: string) => JobProgress | null;
        clear: () => void;
        checkNow: () => number;
        finishNow: (jobId: string) => boolean;
      };
      dishes: {
        stock: () => Readonly<DishStock>;
        add: (recipeId: RecipeId, count: number) => boolean;
        remove: (recipeId: RecipeId, count: number) => boolean;
        collectAll: () => CollectBatchResult | undefined;
        capacity: () => number;
      };
    };
  }
}

export {};
