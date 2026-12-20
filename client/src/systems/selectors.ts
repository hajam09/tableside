import type { ObjectDefId } from '../data/objects';
import { getLevelProgress } from '../data/progression';
import type { DeepReadonly, GameState, PlayerStats } from '../types/gameState';
import type { RecipeId } from '../data/recipes';
import type { DishStock } from '../types/dishes';
import { CookingStatus } from '../types/cooking';
import { getDishStockCapacity, getTotalDishCount } from './cooking/collectRules';

type StateView = Readonly<GameState> | DeepReadonly<GameState>;

export function selectCoins(state: StateView): number {
  return state.player.coins;
}

export function selectGems(state: StateView): number {
  return state.player.gems;
}

export function selectLevel(state: StateView): number {
  return state.player.level;
}

export function selectLevelProgress(state: StateView) {
  return getLevelProgress(state.player.level, state.player.xp);
}

export function selectInventoryCount(state: StateView, defId: ObjectDefId): number {
  return state.inventory.objects[defId] ?? 0;
}

export function selectCanAfford(state: StateView, cost: number): boolean {
  return state.player.coins >= cost;
}

export function selectRestaurantName(state: StateView): string {
  return state.profile.restaurantName;
}

export function selectStats(state: StateView): Readonly<PlayerStats> {
  return state.stats;
}

export function selectDishCount(recipeId: RecipeId) {
  return (state: StateView): number => state.dishes.stock[recipeId] ?? 0;
}

export function selectTotalDishCount(state: StateView): number {
  return getTotalDishCount(state.dishes.stock);
}

export function selectDishStock(state: StateView): Readonly<DishStock> {
  return state.dishes.stock;
}

export function selectIsDishStockFull(state: StateView): boolean {
  return selectTotalDishCount(state) >= getDishStockCapacity();
}

export function selectReadyJobCount(state: StateView): number {
  return state.cooking.jobs.filter((job) => job.status === CookingStatus.READY).length;
}
