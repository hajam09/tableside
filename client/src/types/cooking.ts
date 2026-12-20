import type { Milliseconds } from './index';
import type { RecipeId } from '../data/recipes';

export enum CookingStatus {
  COOKING = 'COOKING',
  // READY arrives in RG-14; BURNT arrives in RG-15. Keep the status field stable.
}

export interface CookingJob {
  id: string;
  stationObjectId: string;
  slotIndex: number;
  recipeId: RecipeId;
  startedAt: number;
  durationMs: Milliseconds;
  ingredientCostPaid: number;
  status: CookingStatus;
}

export enum StartCookingFailure {
  UNKNOWN_STATION = 'UNKNOWN_STATION',
  NOT_A_STATION = 'NOT_A_STATION',
  STATION_BLOCKED = 'STATION_BLOCKED',
  WRONG_STATION_TYPE = 'WRONG_STATION_TYPE',
  RECIPE_LOCKED = 'RECIPE_LOCKED',
  NO_FREE_SLOT = 'NO_FREE_SLOT',
  INSUFFICIENT_FUNDS = 'INSUFFICIENT_FUNDS',
}

export type StartCookingResult =
  | { success: true; job: CookingJob }
  | { success: false; reason: StartCookingFailure };

export interface JobProgress {
  elapsedMs: Milliseconds;
  remainingMs: Milliseconds;
  ratio: number;
  isFinished: boolean;
}
