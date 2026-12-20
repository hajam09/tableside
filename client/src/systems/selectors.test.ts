import { describe, expect, it } from 'vitest';
import { createInitialState } from '../data/initialState';
import {
  selectCanAfford,
  selectCoins,
  selectGems,
  selectInventoryCount,
  selectLevel,
  selectLevelProgress,
  selectRestaurantName,
  selectStats,
} from './selectors';

describe('state selectors', () => {
  it('reads player, profile, inventory and stats without modifying state', () => {
    const state = createInitialState(0);
    state.player.xp = 50;
    state.inventory.objects.table_small = 2;
    expect(selectCoins(state)).toBe(500);
    expect(selectGems(state)).toBe(5);
    expect(selectLevel(state)).toBe(1);
    expect(selectLevelProgress(state).xpIntoLevel).toBe(50);
    expect(selectInventoryCount(state, 'table_small')).toBe(2);
    expect(selectCanAfford(state, 500)).toBe(true);
    expect(selectRestaurantName(state)).toBe('My Restaurant');
    expect(selectStats(state).objectsPlaced).toBe(0);
  });
});
