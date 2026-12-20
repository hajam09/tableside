import type { ImageKey } from '../data/assetManifest';
import type { StationType } from '../data/objects';
import type { Milliseconds } from './index';

export enum DishCategory {
  BREAKFAST = 'BREAKFAST',
  SOUP = 'SOUP',
  MAIN = 'MAIN',
  // DESSERT and DRINK are reserved for later recipe categories.
}

export interface RecipeDefinition {
  id: string;
  name: string;
  description: string;
  category: DishCategory;
  stationType: StationType;
  cookTimeMs: Milliseconds;
  ingredientCost: number;
  sellPrice: number;
  xpReward: number;
  unlockLevel: number;
  iconKey: ImageKey;
  holdTimeMs?: Milliseconds;
}

export interface RecipeEconomics {
  profit: number;
  profitPerMinute: number;
  xpPerMinute: number;
  marginRatio: number;
}
