import type { RecipeId } from '../data/recipes';

export type DishStock = Partial<Record<RecipeId, number>>;

export enum CollectFailure {
  UNKNOWN_JOB = 'UNKNOWN_JOB',
  NOT_READY = 'NOT_READY',
  STOCK_FULL = 'STOCK_FULL',
}

export type CollectResult =
  | {
      success: true;
      jobId: string;
      stationObjectId: string;
      slotIndex: number;
      recipeId: RecipeId;
    }
  | { success: false; reason: CollectFailure; jobId: string };

export type CollectedDish = Extract<CollectResult, { success: true }>;

export interface CollectBatchResult {
  collected: CollectedDish[];
  leftOnStove: number;
  failure: CollectFailure | null;
}
