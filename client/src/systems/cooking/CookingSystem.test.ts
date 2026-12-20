import { afterEach, describe, expect, it, vi } from 'vitest';
import { STARTING_LAYOUT } from '../../data/layouts';
import { createInitialState } from '../../data/initialState';
import { GameEvents } from '../../constants/events';
import { GameStore } from '../GameStore';
import { eventBus } from '../EventBus';
import { TimeService } from '../TimeService';
import { GridModel } from '../grid/GridModel';
import { RestaurantSystem } from '../restaurant/RestaurantSystem';
import { CookingStatus, StartCookingFailure } from '../../types/cooking';
import { CookingSystem } from './CookingSystem';

describe('CookingSystem', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('starts a job, charges the ingredient cost and emits both cooking events once', () => {
    const { store, cooking } = setup();
    vi.stubGlobal('crypto', { randomUUID: () => 'job-1' });
    const started = vi.fn();
    const changed = vi.fn();
    eventBus.on(GameEvents.COOKING_STARTED, started);
    eventBus.on(GameEvents.COOKING_JOBS_CHANGED, changed);

    const result = cooking.startCooking('starter-stove', 'fried_egg');
    expect(result.success).toBe(true);
    expect(store.getState().player.coins).toBe(495);
    expect(store.getState().stats.totalCoinsSpent).toBe(5);
    expect(store.getState().stats.dishesCooked).toBe(0);
    expect(store.getAllCookingJobs()).toHaveLength(1);
    expect(started).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenCalledWith({
      stationObjectId: 'starter-stove',
    });
    if (result.success) expect(result.job).toMatchObject({ slotIndex: 0, status: CookingStatus.COOKING });

    eventBus.off(GameEvents.COOKING_STARTED, started);
    eventBus.off(GameEvents.COOKING_JOBS_CHANGED, changed);
    cooking.destroy();
  });

  it('fills each burner and rejects an additional job without changing state', () => {
    const { store, cooking } = setup();
    let id = 0;
    vi.stubGlobal('crypto', { randomUUID: () => `job-${++id}` });
    const first = cooking.startCooking('starter-stove', 'fried_egg');
    const second = cooking.startCooking('starter-stove', 'buttered_toast');
    expect(first.success && first.job.slotIndex).toBe(0);
    expect(second.success && second.job.slotIndex).toBe(1);
    const before = JSON.stringify(store.getState());
    const started = vi.fn();
    eventBus.on(GameEvents.COOKING_STARTED, started);

    expect(cooking.startCooking('starter-stove', 'fried_egg')).toEqual({
      success: false,
      reason: StartCookingFailure.NO_FREE_SLOT,
    });
    expect(JSON.stringify(store.getState())).toBe(before);
    expect(started).not.toHaveBeenCalled();
    expect(cooking.getFreeSlots('starter-stove')).toEqual([]);
    eventBus.off(GameEvents.COOKING_STARTED, started);
    cooking.destroy();
  });

  it('leaves state and cooking events untouched on rule failures', () => {
    const { store, grid, restaurant, cooking } = setup();
    const started = vi.fn();
    const changed = vi.fn();
    eventBus.on(GameEvents.COOKING_STARTED, started);
    eventBus.on(GameEvents.COOKING_JOBS_CHANGED, changed);
    grid.place({
      id: 'blocker',
      origin: { col: 4, row: 3 },
      footprint: { cols: 1, rows: 1 },
      orientation: 0,
      blocksMovement: true,
    });
    const before = JSON.stringify(store.getState());

    expect(cooking.startCooking('starter-stove', 'fried_egg')).toEqual({
      success: false,
      reason: StartCookingFailure.STATION_BLOCKED,
    });
    expect(JSON.stringify(store.getState())).toBe(before);
    expect(started).not.toHaveBeenCalled();
    expect(changed).not.toHaveBeenCalled();

    eventBus.off(GameEvents.COOKING_STARTED, started);
    eventBus.off(GameEvents.COOKING_JOBS_CHANGED, changed);
    cooking.destroy();
    restaurant.destroy();
  });

  it('advances derived progress using TimeService without changing the saved job', () => {
    const { store, cooking, time } = setup();
    vi.stubGlobal('crypto', { randomUUID: () => 'job-clock' });
    time.setDevOffset(0);
    cooking.startCooking('starter-stove', 'fried_egg');
    const saved = JSON.stringify(store.getAllCookingJobs());
    const job = store.getAllCookingJobs()[0];
    expect(cooking.getProgress(job.id)?.elapsedMs).toBeLessThan(100);
    time.advance(15_000);
    expect(cooking.getProgress(job.id)?.elapsedMs).toBeGreaterThanOrEqual(15_000);
    expect(JSON.stringify(store.getAllCookingJobs())).toBe(saved);
    cooking.destroy();
  });

  it('reports insufficient funds and locked recipes without spending', () => {
    const { store, cooking } = setup();
    store.replaceState({
      ...createInitialState(0),
      player: { ...store.getState().player, coins: 0 },
    });
    const before = JSON.stringify(store.getState());
    expect(cooking.startCooking('starter-stove', 'fried_egg')).toEqual({
      success: false,
      reason: StartCookingFailure.INSUFFICIENT_FUNDS,
    });
    expect(JSON.stringify(store.getState())).toBe(before);
    store.replaceState({
      ...store.getState(),
      player: { ...store.getState().player, coins: 500, level: 1 },
    });
    const lockedBefore = JSON.stringify(store.getState());
    expect(cooking.startCooking('starter-stove', 'tomato_soup')).toEqual({
      success: false,
      reason: StartCookingFailure.RECIPE_LOCKED,
    });
    expect(JSON.stringify(store.getState())).toBe(lockedBefore);
    cooking.destroy();
  });

  it('reverses a spend and its stat if persisting the generated job fails', () => {
    const { store, cooking } = setup();
    vi.stubGlobal('crypto', { randomUUID: () => 'duplicate-job' });
    store.addCookingJob({
      id: 'duplicate-job',
      stationObjectId: 'starter-stove',
      slotIndex: 0,
      recipeId: 'fried_egg',
      startedAt: 1,
      durationMs: 30_000,
      ingredientCostPaid: 5,
      status: CookingStatus.COOKING,
    });
    const before = JSON.stringify(store.getState());
    const started = vi.fn();
    eventBus.on(GameEvents.COOKING_STARTED, started);

    expect(cooking.startCooking('starter-stove', 'buttered_toast')).toEqual({
      success: false,
      reason: StartCookingFailure.NO_FREE_SLOT,
    });
    expect(JSON.stringify(store.getState())).toBe(before);
    expect(store.getState().player.coins).toBe(500);
    expect(store.getState().stats.totalCoinsSpent).toBe(0);
    expect(store.getState().stats.totalCoinsEarned).toBe(0);
    expect(started).not.toHaveBeenCalled();

    eventBus.off(GameEvents.COOKING_STARTED, started);
    cooking.destroy();
  });

  it('rebuilds by dropping jobs whose stations are gone', () => {
    const { store, cooking } = setup();
    store.addCookingJob({
      id: 'orphan',
      stationObjectId: 'missing-station',
      slotIndex: 0,
      recipeId: 'fried_egg',
      startedAt: 1,
      durationMs: 30_000,
      ingredientCostPaid: 5,
      status: CookingStatus.COOKING,
    });
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    cooking.rebuildFromState();
    expect(store.getAllCookingJobs()).toHaveLength(0);
    expect(warning).toHaveBeenCalledOnce();
    warning.mockRestore();
    cooking.destroy();
  });

  function setup() {
    const store = new GameStore();
    const initial = createInitialState(0);
    expect(store.replaceState(initial)).toBe(true);
    const grid = new GridModel(STARTING_LAYOUT);
    const factory = {
      create: vi.fn(() => ({ destroyEntity: vi.fn() })),
    };
    const restaurant = new RestaurantSystem(store, grid, factory);
    restaurant.init();
    const time = new TimeService();
    const cooking = new CookingSystem(store, restaurant.stations, time);
    cooking.init();
    return { store, grid, restaurant, cooking, time };
  }
});
