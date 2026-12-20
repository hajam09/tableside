import { afterEach, describe, expect, it, vi } from 'vitest';
import { STARTING_LAYOUT } from '../../data/layouts';
import { createInitialState } from '../../data/initialState';
import { GameEvents } from '../../constants/events';
import { eventBus } from '../EventBus';
import { Direction } from '../../utils/direction';
import { GameStore } from '../GameStore';
import { GridModel } from '../grid/GridModel';
import { RestaurantSystem } from './RestaurantSystem';
import { getSellValue } from '../../data/objectHelpers';
import { getObjectDef } from '../../data/objects';
import { CookingStatus } from '../../types/cooking';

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
    expect(system.remove('placed-1')).toEqual({ success: true });
    expect(store.getState().player.coins).toBe(475);
    expect(grid.getAllObjects()).toHaveLength(0);

    system.tryPlace('table_small', { col: 3, row: 3 }, 0);
    system.rebuildFromState();
    system.rebuildFromState();
    expect(grid.getAllObjects()).toHaveLength(1);
    expect(factory.create).toHaveBeenCalledTimes(4);
    system.destroy();
  });

  it('uses the catalog refund helper for odd-cost items', () => {
    const { store, system } = setup();
    vi.stubGlobal('crypto', { randomUUID: () => 'cushioned-chair' });
    store.addXp(383);
    expect(system.tryPlace('chair_cushioned', { col: 3, row: 3 }, 0, Direction.SE).success).toBe(
      true,
    );
    const refund = getSellValue(getObjectDef('chair_cushioned'));
    expect(refund).toBe(22);
    expect(system.remove('cushioned-chair')).toEqual({ success: true });
    expect(store.getState().player.coins).toBe(477);
    system.destroy();
  });

  it('places from inventory without charging coins and refuses missing inventory atomically', () => {
    const { store, grid, system } = setup();
    vi.stubGlobal('crypto', { randomUUID: () => 'inventory-table' });
    const coinsBefore = store.getState().player.coins;
    const objectCountBefore = store.getState().restaurant.objects.length;
    const gridCountBefore = grid.getAllObjects().length;

    expect(
      system.tryPlace('table_small', { col: 3, row: 3 }, 0, undefined, { source: 'inventory' }),
    ).toEqual({ success: false, reason: 'NOT_IN_INVENTORY' });
    expect(store.getState().player.coins).toBe(coinsBefore);
    expect(store.getState().restaurant.objects).toHaveLength(objectCountBefore);
    expect(grid.getAllObjects()).toHaveLength(gridCountBefore);

    store.addInventoryObject('table_small');
    expect(
      system.tryPlace('table_small', { col: 3, row: 3 }, 0, undefined, { source: 'inventory' })
        .success,
    ).toBe(true);
    expect(store.getState().player.coins).toBe(coinsBefore);
    expect(store.getInventoryCount('table_small')).toBe(0);
    expect(store.getState().restaurant.objects).toHaveLength(objectCountBefore + 1);
    system.destroy();
  });

  it('refuses to remove a cooking station until its jobs are gone', () => {
    const store = new GameStore();
    const initial = createInitialState(0);
    expect(store.replaceState(initial)).toBe(true);
    const grid = new GridModel(STARTING_LAYOUT);
    const factory = { create: vi.fn(() => ({ destroyEntity: vi.fn() })) };
    const system = new RestaurantSystem(store, grid, factory);
    system.init();
    store.addCookingJob({
      id: 'busy-job',
      stationObjectId: 'starter-stove',
      slotIndex: 0,
      recipeId: 'fried_egg',
      startedAt: 0,
      durationMs: 30_000,
      ingredientCostPaid: 5,
      status: CookingStatus.COOKING,
    });
    expect(store.markCookingJobReady('busy-job')).toBe(true);

    expect(system.remove('starter-stove')).toEqual({
      success: false,
      reason: 'STATION_BUSY',
    });
    expect(store.getPlacedObject('starter-stove')).toBeDefined();
    store.removeCookingJob('busy-job');
    expect(system.remove('starter-stove')).toEqual({ success: true });
    system.destroy();
  });

  it('recomputes station status and emits changes when work cells are occupied or cleared', () => {
    const { system } = setup();
    let nextId = 0;
    vi.stubGlobal('crypto', { randomUUID: () => `placed-${++nextId}` });
    const changed: string[][] = [];
    const listener = (payload: { stationIds: string[] }): void => {
      changed.push(payload.stationIds);
    };
    eventBus.on(GameEvents.STATIONS_CHANGED, listener);

    expect(system.tryPlace('stove_basic', { col: 3, row: 3 }, 0, Direction.SE).success).toBe(true);
    expect(system.stations.getStation('placed-1')?.status).toBe('READY');
    expect(system.tryPlace('table_small', { col: 4, row: 3 }, 0).success).toBe(true);
    expect(system.stations.getStation('placed-1')?.status).toBe('BLOCKED');
    expect(changed.some((ids) => ids.includes('placed-1'))).toBe(true);
    expect(system.remove('placed-2')).toEqual({ success: true });
    expect(system.stations.getStation('placed-1')?.status).toBe('READY');

    eventBus.off(GameEvents.STATIONS_CHANGED, listener);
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
