import type { ObjectDefId } from '../data/objects';
import { getLevelProgress } from '../data/progression';
import type { DeepReadonly, GameState, PlayerStats } from '../types/gameState';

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
