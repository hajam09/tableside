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
import { Direction } from '../../utils/direction';
import { CollectFailure } from '../../types/dishes';

describe('CookingSystem', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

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

  it('marks a due job READY on update and emits its finish event once', () => {
      const now = 1_000_000;
      vi.spyOn(Date, 'now').mockReturnValue(now);
      const { store, cooking } = setup();
      const job = {
        id: 'due-job',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg' as const,
        startedAt: now - 30_000,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.COOKING,
      };
      store.addCookingJob(job);
      const finished = vi.fn();
      const catchup = vi.fn();
      eventBus.on(GameEvents.COOKING_FINISHED, finished);
      eventBus.on(GameEvents.COOKING_CATCHUP, catchup);

      cooking.update();
      cooking.update();

      expect(store.getCookingJob(job.id)?.status).toBe(CookingStatus.READY);
      expect(store.getState().stats.dishesCooked).toBe(1);
      expect(finished).toHaveBeenCalledOnce();
      expect(finished).toHaveBeenCalledWith({
        jobId: job.id,
        stationObjectId: job.stationObjectId,
        slotIndex: 0,
        recipeId: 'fried_egg',
        readyAt: now,
        detectedAt: now,
        wasOffline: false,
      });
      expect(catchup).not.toHaveBeenCalled();
      expect(cooking.runWhenPaused).toBe(true);

      eventBus.off(GameEvents.COOKING_FINISHED, finished);
      eventBus.off(GameEvents.COOKING_CATCHUP, catchup);
      cooking.destroy();
    });

    it('does not scan jobs while the cached next ready time is in the future', () => {
      const now = 1_000_000;
      vi.spyOn(Date, 'now').mockReturnValue(now);
      const { store, cooking } = setup();
      store.addCookingJob({
        id: 'future-job',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        startedAt: now,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.COOKING,
      });
      const getJobs = vi.spyOn(store, 'getAllCookingJobs');

      cooking.update();

      expect(getJobs).not.toHaveBeenCalled();
      cooking.destroy();
    });

    it('finishes overdue jobs chronologically and emits one offline catch-up event', () => {
      const now = 1_000_000;
      vi.spyOn(Date, 'now').mockReturnValue(now);
      const { store, cooking } = setup();
      store.addCookingJob({
        id: 'older',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        startedAt: now - 40_000,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.COOKING,
      });
      store.addCookingJob({
        id: 'recent',
        stationObjectId: 'starter-stove',
        slotIndex: 1,
        recipeId: 'buttered_toast',
        startedAt: now - 31_000,
        durationMs: 30_000,
        ingredientCostPaid: 8,
        status: CookingStatus.COOKING,
      });
      const events: Array<{ jobId: string; wasOffline: boolean }> = [];
      const finished = (payload: { jobId: string; wasOffline: boolean }): void => {
        events.push({ jobId: payload.jobId, wasOffline: payload.wasOffline });
      };
      const catchup = vi.fn();
      eventBus.on(GameEvents.COOKING_FINISHED, finished);
      eventBus.on(GameEvents.COOKING_CATCHUP, catchup);

      expect(cooking.checkNow()).toBe(2);
      expect(events).toEqual([
        { jobId: 'older', wasOffline: true },
        { jobId: 'recent', wasOffline: false },
      ]);
      expect(catchup).toHaveBeenCalledOnce();
      expect(catchup).toHaveBeenCalledWith({ count: 1, recipeIds: ['fried_egg'] });
      expect(store.getState().stats.dishesCooked).toBe(2);
      expect(cooking.checkNow()).toBe(0);
      expect(catchup).toHaveBeenCalledOnce();

      eventBus.off(GameEvents.COOKING_FINISHED, finished);
      eventBus.off(GameEvents.COOKING_CATCHUP, catchup);
      cooking.destroy();
    });

    it('rebuilds loaded state by finishing overdue jobs without touching future jobs', () => {
      const now = 100_000;
      vi.spyOn(Date, 'now').mockReturnValue(now);
      const { store, cooking } = setup();
      store.replaceState({
        ...store.getState(),
        cooking: {
          jobs: [
            {
              id: 'loaded-overdue',
              stationObjectId: 'starter-stove',
              slotIndex: 0,
              recipeId: 'fried_egg',
              startedAt: 0,
              durationMs: 30_000,
              ingredientCostPaid: 5,
              status: CookingStatus.COOKING,
            },
            {
              id: 'loaded-future',
              stationObjectId: 'starter-stove',
              slotIndex: 1,
              recipeId: 'buttered_toast',
              startedAt: 90_000,
              durationMs: 30_000,
              ingredientCostPaid: 8,
              status: CookingStatus.COOKING,
            },
          ],
        },
      });
      const finished = vi.fn();
      eventBus.on(GameEvents.COOKING_FINISHED, finished);

      cooking.rebuildFromState();

      expect(store.getCookingJob('loaded-overdue')?.status).toBe(CookingStatus.READY);
      expect(store.getCookingJob('loaded-future')?.status).toBe(CookingStatus.COOKING);
      expect(finished).toHaveBeenCalledOnce();
      expect(finished).toHaveBeenCalledWith(
        expect.objectContaining({ jobId: 'loaded-overdue', wasOffline: true }),
      );

      eventBus.off(GameEvents.COOKING_FINISHED, finished);
      cooking.destroy();
    });

    it('does not regress READY jobs or finish jobs before their ready time after a clock reversal', () => {
      const now = 100_000;
      vi.spyOn(Date, 'now').mockReturnValue(now);
      const { store, cooking, time } = setup();
      store.addCookingJob({
        id: 'ready-already',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        startedAt: now - 30_000,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.COOKING,
      });
      store.markCookingJobReady('ready-already');
      store.addCookingJob({
        id: 'not-due',
        stationObjectId: 'starter-stove',
        slotIndex: 1,
        recipeId: 'buttered_toast',
        startedAt: now + 10_000,
        durationMs: 30_000,
        ingredientCostPaid: 8,
        status: CookingStatus.COOKING,
      });
      time.setDevOffset(-20_000);

      cooking.checkNow();

      expect(store.getCookingJob('ready-already')?.status).toBe(CookingStatus.READY);
      expect(store.getCookingJob('not-due')?.status).toBe(CookingStatus.COOKING);
      cooking.destroy();
    });

    it('checks on resume, removes listeners on destroy, and isolates a failing finish listener', () => {
      const now = 1_000_000;
      vi.spyOn(Date, 'now').mockReturnValue(now);
      const { store, cooking } = setup();
      store.addCookingJob({
        id: 'finish-a',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        startedAt: now - 40_000,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.COOKING,
      });
      store.addCookingJob({
        id: 'finish-b',
        stationObjectId: 'starter-stove',
        slotIndex: 1,
        recipeId: 'buttered_toast',
        startedAt: now - 40_000,
        durationMs: 30_000,
        ingredientCostPaid: 8,
        status: CookingStatus.COOKING,
      });
      const originalError = console.error;
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const throwingListener = (payload: { jobId: string }): void => {
        if (payload.jobId === 'finish-a') throw new Error('test listener failure');
      };
      const finished = vi.fn();
      eventBus.on(GameEvents.COOKING_FINISHED, throwingListener);
      eventBus.on(GameEvents.COOKING_FINISHED, finished);
      const check = vi.spyOn(cooking, 'checkNow');

      eventBus.emit(GameEvents.GAME_RESUMED, undefined);
      eventBus.emit(GameEvents.TAB_RESUMED, { millisecondsAway: 60_000 });

      expect(check).toHaveBeenCalledTimes(2);
      expect(store.getCookingJob('finish-a')?.status).toBe(CookingStatus.READY);
      expect(store.getCookingJob('finish-b')?.status).toBe(CookingStatus.READY);
      expect(finished).toHaveBeenCalledTimes(2);
      expect(error).toHaveBeenCalled();

      cooking.destroy();
      check.mockClear();
      eventBus.emit(GameEvents.GAME_RESUMED, undefined);
      expect(check).not.toHaveBeenCalled();
      eventBus.off(GameEvents.COOKING_FINISHED, throwingListener);
      eventBus.off(GameEvents.COOKING_FINISHED, finished);
      error.mockRestore();
      console.error = originalError;
    });

    it('collects a job, frees its burner for the next cooking job, and then allows station removal', () => {
      const { store, cooking, restaurant } = setup();
      vi.stubGlobal('crypto', { randomUUID: () => 'replacement-job' });
      store.addCookingJob({
        id: 'ready-to-collect',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        startedAt: 0,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.COOKING,
      });
      store.markCookingJobReady('ready-to-collect');

      expect(cooking.collectJob('ready-to-collect').success).toBe(true);
      const started = cooking.startCooking('starter-stove', 'fried_egg');
      expect(started.success && started.job.slotIndex).toBe(0);
      expect(restaurant.remove('starter-stove')).toEqual({
        success: false,
        reason: 'STATION_BUSY',
      });
      if (started.success) store.removeCookingJob(started.job.id);
      expect(restaurant.remove('starter-stove')).toEqual({ success: true });

      cooking.destroy();
      restaurant.destroy();
    });

    it('collects station batches oldest-first and leaves excess READY jobs when stock fills', () => {
      const { store, cooking } = setup();
      for (const [id, recipeId, startedAt, slotIndex] of [
        ['later', 'buttered_toast', 2_000, 1],
        ['earlier', 'fried_egg', 1_000, 0],
      ] as const) {
        store.addCookingJob({
          id,
          stationObjectId: 'starter-stove',
          slotIndex,
          recipeId,
          startedAt,
          durationMs: 30_000,
          ingredientCostPaid: 5,
          status: CookingStatus.COOKING,
        });
        store.markCookingJobReady(id);
      }
      const order: string[] = [];
      const collected = (payload: { jobId: string }): void => {
        order.push(payload.jobId);
      };
      eventBus.on(GameEvents.DISH_COLLECTED, collected);

      const result = cooking.collectAtStation('starter-stove');
      expect(result.collected.map((dish) => dish.jobId)).toEqual(['earlier', 'later']);
      expect(order).toEqual(['earlier', 'later']);
      expect(result.leftOnStove).toBe(0);

      store.addCookingJob({
        id: 'partial-a',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        startedAt: 3_000,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.COOKING,
      });
      store.markCookingJobReady('partial-a');
      store.addCookingJob({
        id: 'partial-b',
        stationObjectId: 'starter-stove',
        slotIndex: 1,
        recipeId: 'buttered_toast',
        startedAt: 4_000,
        durationMs: 30_000,
        ingredientCostPaid: 8,
        status: CookingStatus.COOKING,
      });
      store.markCookingJobReady('partial-b');
      store.addDishToStock('tomato_soup', 21, 24);

      const partial = cooking.collectAtStation('starter-stove');
      expect(partial.collected.map((dish) => dish.jobId)).toEqual(['partial-a']);
      expect(partial.leftOnStove).toBe(1);
      expect(partial.failure).toBe(CollectFailure.STOCK_FULL);
      expect(store.getCookingJob('partial-b')?.status).toBe(CookingStatus.READY);

      eventBus.off(GameEvents.DISH_COLLECTED, collected);
      cooking.destroy();
    });

    it('collects across stations in global ready-time order', () => {
      const { store, cooking, restaurant } = setup();
      let id = 0;
      vi.stubGlobal('crypto', { randomUUID: () => `extra-stove-${++id}` });
      expect(restaurant.tryPlace('stove_basic', { col: 7, row: 7 }, 0, Direction.SE).success).toBe(
        true,
      );
      store.addCookingJob({
        id: 'global-late',
        stationObjectId: 'extra-stove-1',
        slotIndex: 0,
        recipeId: 'buttered_toast',
        startedAt: 2_000,
        durationMs: 30_000,
        ingredientCostPaid: 8,
        status: CookingStatus.COOKING,
      });
      store.markCookingJobReady('global-late');
      store.addCookingJob({
        id: 'global-early',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        startedAt: 1_000,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.COOKING,
      });
      store.markCookingJobReady('global-early');

      expect(cooking.collectAll().collected.map((dish) => dish.jobId)).toEqual([
        'global-early',
        'global-late',
      ]);

      cooking.destroy();
      restaurant.destroy();
    });

    it('recomputes the cached ready time after collection and collects a just-finished catch-up dish', () => {
      const now = 1_000_000;
      vi.spyOn(Date, 'now').mockReturnValue(now);
      const { store, cooking } = setup();
      store.addCookingJob({
        id: 'ready-to-remove',
        stationObjectId: 'starter-stove',
        slotIndex: 0,
        recipeId: 'fried_egg',
        startedAt: now - 30_000,
        durationMs: 30_000,
        ingredientCostPaid: 5,
        status: CookingStatus.COOKING,
      });
      store.markCookingJobReady('ready-to-remove');
      store.addCookingJob({
        id: 'future-cooking',
        stationObjectId: 'starter-stove',
        slotIndex: 1,
        recipeId: 'buttered_toast',
        startedAt: now,
        durationMs: 30_000,
        ingredientCostPaid: 8,
        status: CookingStatus.COOKING,
      });
      expect(cooking.collectJob('ready-to-remove').success).toBe(true);
      const scan = vi.spyOn(store, 'getAllCookingJobs');
      cooking.update();
      expect(scan).not.toHaveBeenCalled();

      store.replaceState({
        ...store.getState(),
        cooking: {
          jobs: [
            {
              id: 'catchup-job',
              stationObjectId: 'starter-stove',
              slotIndex: 0,
              recipeId: 'fried_egg',
              startedAt: now - 60_000,
              durationMs: 30_000,
              ingredientCostPaid: 5,
              status: CookingStatus.COOKING,
            },
            {
              ...store.getCookingJob('future-cooking')!,
            },
          ],
        },
      });
      cooking.checkNow();
      expect(store.getCookingJob('catchup-job')?.status).toBe(CookingStatus.READY);
      expect(cooking.collectJob('catchup-job').success).toBe(true);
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
