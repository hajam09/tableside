import { afterEach, describe, expect, it, vi } from 'vitest';
import { STARTING_LAYOUT } from '../../data/layouts';
import { createInitialState } from '../../data/initialState';
import { GameStore } from '../GameStore';
import { GridModel } from '../grid/GridModel';
import { RestaurantSystem } from './RestaurantSystem';

describe('RestaurantSystem', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('spends coins to place, refuses insufficient funds and occupied cells atomically', () => {
    const { store, grid, system } = setup();
    vi.stubGlobal('crypto', { randomUUID: () => 'placed-1' });

    expect(system.tryPlace('table_small', { col: 3, row: 3 }, 0).success).toBe(true);
    expect(store.getState().player.coins).toBe(450);
    expect(grid.getAllObjects()).toHaveLength(1);
    expect(store.getState().restaurant.objects).toHaveLength(1);
    expect(system.tryPlace('chair_basic', { col: 3, row: 3 }, 0)).toEqual({
      success: false,
      reason: 'CELL_OCCUPIED',
    });
    expect(store.getState().player.coins).toBe(450);

    store.replaceState({
      ...createInitialState(0),
      player: { ...store.getState().player, coins: 10 },
      restaurant: { objects: [...store.getState().restaurant.objects] },
    });
    expect(system.tryPlace('chair_basic', { col: 4, row: 3 }, 0)).toEqual({
      success: false,
      reason: 'INSUFFICIENT_FUNDS',
    });
    expect(store.getState().player.coins).toBe(10);
    expect(store.getState().restaurant.objects).toHaveLength(1);
    system.destroy();
  });

  it('refunds half the cost on removal and rebuilds grid/entity occupancy from state', () => {
    const { store, grid, system, factory } = setup();
    vi.stubGlobal('crypto', { randomUUID: () => 'placed-1' });
    system.tryPlace('table_small', { col: 3, row: 3 }, 0);
    expect(system.remove('placed-1')).toBe(true);
    expect(store.getState().player.coins).toBe(475);
    expect(grid.getAllObjects()).toHaveLength(0);

    system.tryPlace('table_small', { col: 3, row: 3 }, 0);
    system.rebuildFromState();
    system.rebuildFromState();
    expect(grid.getAllObjects()).toHaveLength(1);
    expect(factory.create).toHaveBeenCalledTimes(4);
    system.destroy();
  });

  function setup() {
    const store = new GameStore();
    const initial = createInitialState(0);
    store.replaceState({ ...initial, restaurant: { objects: [] } });
    const grid = new GridModel(STARTING_LAYOUT);
    const factory = {
      create: vi.fn(() => ({ destroyEntity: vi.fn() })),
    };
    const system = new RestaurantSystem(store, grid, factory);
    system.init();
    return { store, grid, system, factory };
  }
});
