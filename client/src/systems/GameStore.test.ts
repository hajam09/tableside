import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameEvents } from '../constants/events';
import { eventBus } from './EventBus';
import { GameStore } from './GameStore';
import { Direction } from '../utils/direction';
import { MAX_LEVEL } from '../constants/gameConstants';
import { CookingStatus } from '../types/cooking';
import { validateGameState } from './stateValidation';
import { installCookingStoreDevMethod } from '../dev/cookingStoreDebug';
import { CollectFailure } from '../types/dishes';

describe('GameStore', () => {
  let store: GameStore;

  beforeEach(() => {
    store = new GameStore();
  });

  it('adds and spends coins with change events', () => {
    const changes: Array<{ coins: number; delta: number }> = [];
    const listener = (payload: { coins: number; delta: number }): void => {
      changes.push(payload);
    };
    eventBus.on(GameEvents.COINS_CHANGED, listener);

    store.addCoins(25);
    expect(store.getState().player.coins).toBe(525);
    expect(store.spendCoins(100)).toBe(true);
    expect(store.getState().player.coins).toBe(425);
    expect(changes).toEqual([
      { coins: 525, delta: 25 },
      { coins: 425, delta: -100 },
    ]);

    eventBus.off(GameEvents.COINS_CHANGED, listener);
  });

  it('does not change state or emit an event when funds are insufficient', () => {
    const listener = vi.fn();
    eventBus.on(GameEvents.COINS_CHANGED, listener);
    const state = store.getState();

    expect(store.spendCoins(501)).toBe(false);
    expect(store.getState()).toBe(state);
    expect(listener).not.toHaveBeenCalled();

    eventBus.off(GameEvents.COINS_CHANGED, listener);
  });

  it('rejects invalid amounts in development', () => {
    expect(() => store.addCoins(-1)).toThrow(/non-negative integer/);
    expect(() => store.addXp(Number.NaN)).toThrow(/non-negative integer/);
    expect(() => store.addGems(1.5)).toThrow(/non-negative integer/);
    expect(() => store.incrementStat('dishesServed', -1)).toThrow(/non-negative integer/);
    expect(store.getState().player.coins).toBe(500);
  });

  it('supports multiple level-ups from a single XP gain', () => {
    const levelEvents: Array<{ level: number; delta: number }> = [];
    const listener = (payload: { level: number; delta: number }): void => {
      levelEvents.push(payload);
    };
    eventBus.on(GameEvents.LEVEL_UP, listener);

    store.addXp(903);

    expect(store.getState().player).toMatchObject({ level: 4, xp: 0 });
    expect(levelEvents).toEqual([{ level: 4, delta: 3 }]);
    eventBus.off(GameEvents.LEVEL_UP, listener);
  });

  it('carries XP remainder and stops at MAX_LEVEL while recording the total', () => {
    store.addXp(101);
    expect(store.getState().player).toMatchObject({ level: 2, xp: 1 });
    store.replaceState({
      ...store.getState(),
      player: { ...store.getState().player, level: MAX_LEVEL - 1, xp: 0 },
    });

    const levelUp = vi.fn();
    eventBus.on(GameEvents.LEVEL_UP, levelUp);
    store.addXp(10_000_000);
    expect(store.getState().player).toMatchObject({ level: MAX_LEVEL, xp: 0 });
    expect(store.getState().stats.totalXpEarned).toBe(10_000_101);
    expect(levelUp).toHaveBeenCalledOnce();
    store.addXp(100);
    expect(store.getState().player).toMatchObject({ level: MAX_LEVEL, xp: 0 });
    expect(store.getState().stats.totalXpEarned).toBe(10_000_201);
    expect(levelUp).toHaveBeenCalledOnce();
    eventBus.off(GameEvents.LEVEL_UP, levelUp);
  });

  it('adds and removes inventory items, emits one event per action, and deletes zero counts', () => {
    const changes: Array<{ defId: string; count: number; delta: number }> = [];
    const listener = (payload: { defId: string; count: number; delta: number }): void => {
      changes.push(payload);
    };
    eventBus.on(GameEvents.INVENTORY_CHANGED, listener);

    store.addInventoryObject('chair_basic', 2);
    expect(store.getInventoryCount('chair_basic')).toBe(2);
    expect(store.removeInventoryObject('chair_basic')).toBe(true);
    expect(store.getInventoryCount('chair_basic')).toBe(1);
    expect(store.removeInventoryObject('chair_basic')).toBe(true);
    expect(Object.hasOwn(store.getState().inventory.objects, 'chair_basic')).toBe(false);
    const before = store.getState();
    expect(store.removeInventoryObject('chair_basic')).toBe(false);
    expect(store.getState()).toBe(before);
    expect(changes).toEqual([
      { defId: 'chair_basic', count: 2, delta: 2 },
      { defId: 'chair_basic', count: 1, delta: -1 },
      { defId: 'chair_basic', count: 0, delta: -1 },
    ]);

    eventBus.off(GameEvents.INVENTORY_CHANGED, listener);
    expect(() => store.addInventoryObject('table_small', -1)).toThrow(/non-negative integer/);
    expect(() => store.removeInventoryObject('table_small', 1.5)).toThrow(
      /non-negative integer/,
    );
  });

  it('normalizes restaurant names and only emits for valid input', () => {
    const listener = vi.fn();
    eventBus.on(GameEvents.PROFILE_CHANGED, listener);
    expect(store.setRestaurantName('  The   Cozy   Spoon  ')).toBe(true);
    expect(store.getState().profile.restaurantName).toBe('The Cozy Spoon');
    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith({ restaurantName: 'The Cozy Spoon' });

    expect(store.setRestaurantName('   ')).toBe(false);
    expect(store.setRestaurantName('x'.repeat(25))).toBe(false);
    expect(store.setRestaurantName(12 as unknown as string)).toBe(false);
    expect(listener).toHaveBeenCalledOnce();
    eventBus.off(GameEvents.PROFILE_CHANGED, listener);
  });

  it('tracks earned and spent totals only when the corresponding action succeeds', () => {
    store.addCoins(25);
    expect(store.spendCoins(100)).toBe(true);
    expect(store.spendCoins(100_000)).toBe(false);
    store.addXp(10);
    expect(store.getState().stats).toMatchObject({
      totalCoinsEarned: 25,
      totalCoinsSpent: 100,
      totalXpEarned: 10,
    });
  });

  it('resets profile, player, restaurant, inventory and stats to fresh defaults', () => {
    store.addInventoryObject('table_small', 3);
    store.setRestaurantName('A Different Place');
    store.addCoins(10);
    store.addXp(50);
    store.incrementStat('dishesServed', 4);
    store.reset();

    const fresh = store.getState();
    expect(fresh.profile.restaurantName).toBe('My Restaurant');
    expect(fresh.player).toEqual({ coins: 500, gems: 5, xp: 0, level: 1 });
    expect(fresh.restaurant.objects).toHaveLength(4);
    expect(fresh.inventory.objects).toEqual({});
    expect(Object.values(fresh.stats).every((count) => count === 0)).toBe(true);
    expect(fresh.meta.lastSavedAt).toBeNull();
    expect(fresh.meta.saveVersion).toBe(7);
  });

  it('keeps the complete state JSON-serializable and valid', async () => {
    const { validateGameState } = await import('./stateValidation');
    store.addCookingJob({
      id: 'json-job',
      stationObjectId: 'starter-stove',
      slotIndex: 0,
      recipeId: 'fried_egg',
      startedAt: 123,
      durationMs: 30_000,
      ingredientCostPaid: 5,
      status: CookingStatus.COOKING,
    });
    const parsed = JSON.parse(JSON.stringify(store.getState())) as unknown;
    expect(parsed).toEqual(store.getState());
    expect(validateGameState(parsed).ok).toBe(true);
  });

  it('clears jobs on reset and emits once per affected station', () => {
    store.addCookingJob({
      id: 'job-a',
      stationObjectId: 'stove-a',
      slotIndex: 0,
      recipeId: 'fried_egg',
      startedAt: 1,
      durationMs: 30_000,
      ingredientCostPaid: 5,
      status: CookingStatus.COOKING,
    });
    store.addCookingJob({
      id: 'job-b',
      stationObjectId: 'stove-a',
      slotIndex: 1,
      recipeId: 'buttered_toast',
      startedAt: 1,
      durationMs: 60_000,
      ingredientCostPaid: 8,
      status: CookingStatus.COOKING,
    });
    store.addCookingJob({
      id: 'job-c',
      stationObjectId: 'stove-b',
      slotIndex: 0,
      recipeId: 'fried_egg',
      startedAt: 1,
      durationMs: 30_000,
      ingredientCostPaid: 5,
      status: CookingStatus.COOKING,
    });
    const changed = vi.fn();
    eventBus.on(GameEvents.COOKING_JOBS_CHANGED, changed);

    store.reset();

    expect(store.getAllCookingJobs()).toHaveLength(0);
    expect(changed).toHaveBeenCalledTimes(2);
    expect(changed).toHaveBeenCalledWith({ stationObjectId: 'stove-a' });
    expect(changed).toHaveBeenCalledWith({ stationObjectId: 'stove-b' });
    eventBus.off(GameEvents.COOKING_JOBS_CHANGED, changed);
  });

  it('marks a cooking job ready exactly once and increments dishes cooked atomically', () => {
    installCookingStoreDevMethod(store);
    store.addCookingJob({
      id: 'ready-once',
      stationObjectId: 'stove-ready',
      slotIndex: 0,
      recipeId: 'fried_egg',
      startedAt: 1,
      durationMs: 30_000,
      ingredientCostPaid: 5,
      status: CookingStatus.COOKING,
    });
    const changed = vi.fn();
    eventBus.on(GameEvents.COOKING_JOBS_CHANGED, changed);
    changed.mockClear();

    expect(store.markCookingJobReady('ready-once')).toBe(true);
    expect(store.getCookingJob('ready-once')?.status).toBe(CookingStatus.READY);
    expect(store.getState().stats.dishesCooked).toBe(1);
    expect(changed).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenCalledWith({ stationObjectId: 'stove-ready' });
    const readyState = store.getState();
    expect(store.markCookingJobReady('ready-once')).toBe(false);
    expect(store.markCookingJobReady('missing')).toBe(false);
    expect(store.getState()).toBe(readyState);
    expect(store.getState().stats.dishesCooked).toBe(1);
    expect(changed).toHaveBeenCalledOnce();
    expect(
      store.replaceCookingJobForDev({
        ...store.getCookingJob('ready-once')!,
        status: CookingStatus.COOKING,
      }),
    ).toBe(false);
    eventBus.off(GameEvents.COOKING_JOBS_CHANGED, changed);
  });

  it('round-trips READY jobs through JSON validation', () => {
    store.addCookingJob({
      id: 'ready-json',
      stationObjectId: 'starter-stove',
      slotIndex: 0,
      recipeId: 'fried_egg',
      startedAt: 1,
      durationMs: 30_000,
      ingredientCostPaid: 5,
      status: CookingStatus.COOKING,
    });
    store.markCookingJobReady('ready-json');
    store.addDishToStock('fried_egg', 2, 24);
    const parsed: unknown = JSON.parse(JSON.stringify(store.getState()));
    expect(parsed).toEqual(store.getState());
    expect(validateGameState(parsed).ok).toBe(true);
  });

  it('collects a READY job atomically and emits one event per changed slice', () => {
      store.addCookingJob({
        id: 'collect-once',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        startedAt: 0,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.COOKING,
      });
      store.markCookingJobReady('collect-once');
      const statsBefore = { ...store.getState().stats };
      const order: string[] = [];
      const collected = vi.fn(() => order.push('collected'));
      const changed = vi.fn(() => order.push('jobs'));
      const stockChanged = vi.fn(() => order.push('stock'));
      eventBus.on(GameEvents.DISH_COLLECTED, collected);
      eventBus.on(GameEvents.COOKING_JOBS_CHANGED, changed);
      eventBus.on(GameEvents.DISH_STOCK_CHANGED, stockChanged);
      collected.mockClear();
      changed.mockClear();
      stockChanged.mockClear();
      order.length = 0;

      expect(store.collectCookingJob('collect-once', 24)).toEqual({
        success: true,
        jobId: 'collect-once',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
      });
      expect(store.getCookingJob('collect-once')).toBeUndefined();
      expect(store.getDishCount('fried_egg')).toBe(1);
      expect(store.getTotalDishCount()).toBe(1);
      expect(store.getState().stats).toEqual(statsBefore);
      expect(collected).toHaveBeenCalledOnce();
      expect(changed).toHaveBeenCalledOnce();
      expect(stockChanged).toHaveBeenCalledOnce();
      expect(stockChanged).toHaveBeenCalledWith({
        recipeId: 'fried_egg',
        count: 1,
        delta: 1,
        total: 1,
      });
      expect(order).toEqual(['collected', 'jobs', 'stock']);

      eventBus.off(GameEvents.DISH_COLLECTED, collected);
      eventBus.off(GameEvents.COOKING_JOBS_CHANGED, changed);
      eventBus.off(GameEvents.DISH_STOCK_CHANGED, stockChanged);
  });

  it('does not mutate or emit when collection fails or is repeated', () => {
      store.addCookingJob({
        id: 'not-ready',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        startedAt: 0,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.COOKING,
      });
      const dishCollected = vi.fn();
      const stockChanged = vi.fn();
      const jobsChanged = vi.fn();
      eventBus.on(GameEvents.DISH_COLLECTED, dishCollected);
      eventBus.on(GameEvents.DISH_STOCK_CHANGED, stockChanged);
      eventBus.on(GameEvents.COOKING_JOBS_CHANGED, jobsChanged);
      jobsChanged.mockClear();
      const before = JSON.stringify(store.getState());

      expect(store.collectCookingJob('missing', 24)).toEqual({
        success: false,
        reason: CollectFailure.UNKNOWN_JOB,
        jobId: 'missing',
      });
      expect(store.collectCookingJob('not-ready', 24)).toEqual({
        success: false,
        reason: CollectFailure.NOT_READY,
        jobId: 'not-ready',
      });
      store.markCookingJobReady('not-ready');
      store.addDishToStock('fried_egg', 24, 24);
      const fullBefore = JSON.stringify(store.getState());
      jobsChanged.mockClear();
      dishCollected.mockClear();
      stockChanged.mockClear();
      expect(store.collectCookingJob('not-ready', 24)).toEqual({
        success: false,
        reason: CollectFailure.STOCK_FULL,
        jobId: 'not-ready',
      });
      expect(JSON.stringify(store.getState())).toBe(fullBefore);
      store.removeDishFromStock('fried_egg', 24);
      expect(store.collectCookingJob('not-ready', 24).success).toBe(true);
      const afterSuccess = JSON.stringify(store.getState());
      expect(store.collectCookingJob('not-ready', 24)).toEqual({
        success: false,
        reason: CollectFailure.UNKNOWN_JOB,
        jobId: 'not-ready',
      });
      expect(JSON.stringify(store.getState())).toBe(afterSuccess);
      expect(dishCollected).toHaveBeenCalledOnce();
      expect(stockChanged).toHaveBeenCalledTimes(2);
      expect(jobsChanged).toHaveBeenCalledOnce();
      expect(before).not.toBe(fullBefore);

      eventBus.off(GameEvents.DISH_COLLECTED, dishCollected);
      eventBus.off(GameEvents.DISH_STOCK_CHANGED, stockChanged);
      eventBus.off(GameEvents.COOKING_JOBS_CHANGED, jobsChanged);
  });

  it('adds and removes dish stock with capacity, validation and zero-key deletion', () => {
      const changed = vi.fn();
      eventBus.on(GameEvents.DISH_STOCK_CHANGED, changed);
      expect(store.addDishToStock('fried_egg', 3, 3)).toBe(true);
      expect(store.addDishToStock('buttered_toast', 1, 3)).toBe(false);
      expect(store.getDishStock()).toEqual({ fried_egg: 3 });
      expect(store.removeDishFromStock('fried_egg', 4)).toBe(false);
      expect(store.removeDishFromStock('fried_egg', 3)).toBe(true);
      expect(Object.hasOwn(store.getDishStock(), 'fried_egg')).toBe(false);
      expect(changed).toHaveBeenCalledTimes(2);
      expect(() => store.addDishToStock('fried_egg', -1, 24)).toThrow(/non-negative integer/);
      expect(() => store.removeDishFromStock('fried_egg', Number.NaN)).toThrow(
        /non-negative integer/,
      );
      eventBus.off(GameEvents.DISH_STOCK_CHANGED, changed);
  });

  it('resets dish stock and emits one stock event per stocked recipe', () => {
      store.addDishToStock('fried_egg', 2, 24);
      store.addDishToStock('buttered_toast', 1, 24);
      const changed = vi.fn();
      eventBus.on(GameEvents.DISH_STOCK_CHANGED, changed);

      store.reset();

      expect(store.getDishStock()).toEqual({});
      expect(changed).toHaveBeenCalledTimes(2);
      expect(changed).toHaveBeenCalledWith({
        recipeId: 'fried_egg',
        count: 0,
        delta: -2,
        total: 0,
      });
      expect(changed).toHaveBeenCalledWith({
        recipeId: 'buttered_toast',
        count: 0,
        delta: -1,
        total: 0,
      });
      eventBus.off(GameEvents.DISH_STOCK_CHANGED, changed);
  });

  it('adds and removes placed objects and rejects duplicate ids', () => {
    const record = {
      id: 'table-1',
      defId: 'table_small' as const,
      origin: { col: 5, row: 5 },
      orientation: 0 as const,
      facing: null,
    };

    expect(store.addPlacedObject(record)).toBe(true);
    expect(store.getPlacedObject(record.id)).toEqual(record);
    expect(() => store.addPlacedObject(record)).toThrow(/duplicate or empty id/);
    expect(store.getState().restaurant.objects).toHaveLength(5);
    expect(store.removePlacedObject(record.id)).toBe(true);
    expect(store.removePlacedObject(record.id)).toBe(false);
    expect(store.getPlacedObject(record.id)).toBeUndefined();
    expect(store.getState().restaurant.objects).toHaveLength(4);
  });

  it('requires facings for stations and chairs, and null facing for decor', () => {
    expect(() =>
      store.addPlacedObject({
        id: 'stove-null-facing',
        defId: 'stove_basic',
        origin: { col: 3, row: 3 },
        orientation: 0,
        facing: null,
      }),
    ).toThrow(/invalid facing/);
    expect(() =>
      store.addPlacedObject({
        id: 'chair-null-facing',
        defId: 'chair_basic',
        origin: { col: 4, row: 5 },
        orientation: 0,
        facing: null,
      }),
    ).toThrow(/invalid facing/);
    expect(() =>
      store.addPlacedObject({
        id: 'decor-facing',
        defId: 'plant_small',
        origin: { col: 6, row: 5 },
        orientation: 0,
        facing: Direction.SE,
      }),
    ).toThrow(/invalid facing/);
    expect(store.getState().restaurant.objects).toHaveLength(4);
  });

  it('notifies only when the selected value changes and supports unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = store.subscribe((state) => state.player.coins, listener);

    store.addXp(10);
    expect(listener).not.toHaveBeenCalled();
    store.addCoins(10);
    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith(510, 500);

    unsubscribe();
    store.addCoins(10);
    expect(listener).toHaveBeenCalledOnce();
  });
});
