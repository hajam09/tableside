import type { Milliseconds } from '../types';
import type { GridBounds, GridObjectInfo } from '../types/grid';
import type { GridPosition } from '../types';
import type { ObjectCategory, ObjectDefId } from '../data/objects';
import type { RecipeId } from '../data/recipes';

export enum GameEvents {
  GAME_READY = 'GAME_READY',
  GAME_PAUSED = 'GAME_PAUSED',
  GAME_RESUMED = 'GAME_RESUMED',
  TAB_RESUMED = 'TAB_RESUMED',
  COINS_CHANGED = 'COINS_CHANGED',
  GEMS_CHANGED = 'GEMS_CHANGED',
  XP_CHANGED = 'XP_CHANGED',
  LEVEL_UP = 'LEVEL_UP',
  INVENTORY_CHANGED = 'INVENTORY_CHANGED',
  PROFILE_CHANGED = 'PROFILE_CHANGED',
  COOKING_STARTED = 'COOKING_STARTED',
  COOKING_FINISHED = 'COOKING_FINISHED',
  COOKING_CATCHUP = 'COOKING_CATCHUP',
  COOKING_JOBS_CHANGED = 'COOKING_JOBS_CHANGED',
  DISH_COLLECTED = 'DISH_COLLECTED',
  DISH_STOCK_CHANGED = 'DISH_STOCK_CHANGED',
  GRID_OBJECT_PLACED = 'GRID_OBJECT_PLACED',
  GRID_OBJECT_REMOVED = 'GRID_OBJECT_REMOVED',
  GRID_OBJECT_MOVED = 'GRID_OBJECT_MOVED',
  GRID_AREA_UNLOCKED = 'GRID_AREA_UNLOCKED',
  TABLE_SEATS_CHANGED = 'TABLE_SEATS_CHANGED',
  STATIONS_CHANGED = 'STATIONS_CHANGED',
  OBJECT_CLICKED = 'OBJECT_CLICKED',
  TOAST_REQUESTED = 'TOAST_REQUESTED',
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
  [GameEvents.INVENTORY_CHANGED]: { defId: ObjectDefId; count: number; delta: number };
  [GameEvents.PROFILE_CHANGED]: { restaurantName: string };
  [GameEvents.COOKING_STARTED]: {
    jobId: string;
    stationObjectId: string;
    slotIndex: number;
    recipeId: RecipeId;
    startedAt: number;
    durationMs: Milliseconds;
  };
  [GameEvents.COOKING_FINISHED]: {
    jobId: string;
    stationObjectId: string;
    slotIndex: number;
    recipeId: RecipeId;
    readyAt: number;
    detectedAt: number;
    wasOffline: boolean;
  };
  [GameEvents.COOKING_CATCHUP]: { count: number; recipeIds: RecipeId[] };
  [GameEvents.COOKING_JOBS_CHANGED]: { stationObjectId: string };
  [GameEvents.DISH_COLLECTED]: {
    jobId: string;
    stationObjectId: string;
    slotIndex: number;
    recipeId: RecipeId;
  };
  [GameEvents.DISH_STOCK_CHANGED]: {
    recipeId: RecipeId;
    count: number;
    delta: number;
    total: number;
  };
  [GameEvents.GRID_OBJECT_PLACED]: {
    id: string;
    object: Readonly<GridObjectInfo>;
    positions: readonly GridPosition[];
  };
  [GameEvents.GRID_OBJECT_REMOVED]: {
    id: string;
    origin: GridPosition;
    positions: readonly GridPosition[];
  };
  [GameEvents.GRID_OBJECT_MOVED]: {
    id: string;
    from: GridPosition;
    to: GridPosition;
    previousOrientation: GridObjectInfo['orientation'];
    orientation: GridObjectInfo['orientation'];
    positions: readonly GridPosition[];
  };
  [GameEvents.GRID_AREA_UNLOCKED]: {
    bounds: GridBounds;
    positions: readonly GridPosition[];
  };
  [GameEvents.TABLE_SEATS_CHANGED]: { tableId: string; seatCount: number };
  [GameEvents.STATIONS_CHANGED]: { stationIds: string[] };
  [GameEvents.OBJECT_CLICKED]: {
    objectId: string;
    defId: ObjectDefId;
    category: ObjectCategory;
    cell: GridPosition;
  };
  [GameEvents.TOAST_REQUESTED]: { text: string; durationMs: number };
}
