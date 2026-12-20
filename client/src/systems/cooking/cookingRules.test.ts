import { describe, expect, it } from 'vitest';
import { StationType } from '../../data/objects';
import { getRecipe } from '../../data/recipeHelpers';
import { CookingStatus, StartCookingFailure } from '../../types/cooking';
import type { CookingJob } from '../../types/cooking';
import type { RecipeDefinition } from '../../types/recipes';
import { Direction } from '../../utils/direction';
import { StationStatus, type Station } from '../restaurant/StationModel';
import {
  canStartCooking,
  createCookingJob,
  getFreeSlotIndex,
  getJobReadyAt,
  getJobProgress,
  getJobsToFinish,
  getNextReadyAt,
  getTimeSinceReady,
  isJobFinished,
} from './cookingRules';

const station: Station = {
  id: 'stove-1',
  objectId: 'stove-1',
  type: StationType.STOVE,
  origin: { col: 3, row: 3 },
  facing: Direction.SE,
  workCell: { col: 4, row: 3 },
  slots: 2,
  status: StationStatus.READY,
};

function job(id: string, slotIndex: number, startedAt = 1_000): CookingJob {
  return {
    id,
    stationObjectId: station.id,
    slotIndex,
    recipeId: 'fried_egg',
    startedAt,
    durationMs: 30_000,
    ingredientCostPaid: 5,
    status: CookingStatus.COOKING,
  };
}

describe('cooking rules', () => {
  it('finds the lowest open slot, including gaps', () => {
    expect(getFreeSlotIndex(2, [])).toBe(0);
    expect(getFreeSlotIndex(3, [job('one', 0), job('three', 2)])).toBe(1);
    expect(getFreeSlotIndex(2, [job('one', 0), job('two', 1)])).toBeNull();
    expect(getFreeSlotIndex(1, [job('one', 0)])).toBeNull();
  });

  it('derives and clamps job progress around the start and end timestamps', () => {
    const cooking = job('one', 0);
    expect(getJobProgress(cooking, 1_000)).toEqual({
      elapsedMs: 0,
      remainingMs: 30_000,
      ratio: 0,
      isFinished: false,
    });
    expect(getJobProgress(cooking, 16_000)).toMatchObject({
      elapsedMs: 15_000,
      remainingMs: 15_000,
      ratio: 0.5,
      isFinished: false,
    });
    expect(getJobProgress(cooking, 31_000)).toMatchObject({
      elapsedMs: 30_000,
      remainingMs: 0,
      ratio: 1,
      isFinished: true,
    });
    expect(getJobProgress(cooking, 90_000).ratio).toBe(1);
    expect(getJobProgress(cooking, 0)).toMatchObject({
      elapsedMs: 0,
      remainingMs: 30_000,
      ratio: 0,
      isFinished: false,
    });
  });

  it('derives the exact ready time and completion boundary', () => {
    const cooking = job('one', 0);
    expect(getJobReadyAt(cooking)).toBe(31_000);
    expect(isJobFinished(cooking, 30_999)).toBe(false);
    expect(isJobFinished(cooking, 31_000)).toBe(true);
    expect(isJobFinished(cooking, 90_000)).toBe(true);
  });

  it('finds the next cooking completion and ignores READY jobs', () => {
    const first = job('first', 0, 1_000);
    const later = job('later', 1, 2_000);
    expect(getNextReadyAt([])).toBeNull();
    expect(getNextReadyAt([first])).toBe(31_000);
    expect(getNextReadyAt([later, first])).toBe(31_000);
    expect(getNextReadyAt([{ ...first, status: CookingStatus.READY }])).toBeNull();
  });

  it('returns only due cooking jobs in ready-time and stable id order', () => {
    const late = job('late', 0, 2_000);
    const tieB = job('b', 1, 1_000);
    const tieA = job('a', 2, 1_000);
    const ready = { ...job('ready', 3, 0), status: CookingStatus.READY };
    expect(getJobsToFinish([late, ready, tieB, tieA], 30_999)).toEqual([]);
    expect(getJobsToFinish([late, ready], 32_000)).toEqual([late]);
    expect(getJobsToFinish([late, tieB, tieA, ready], 33_000)).toEqual([tieA, tieB, late]);
  });

  it('derives elapsed time since readiness and keeps READY progress stable', () => {
    const cooking = job('one', 0);
    const ready = { ...cooking, status: CookingStatus.READY };
    expect(getTimeSinceReady(cooking, 30_999)).toBe(0);
    expect(getTimeSinceReady(cooking, 31_000)).toBe(0);
    expect(getTimeSinceReady(cooking, 32_500)).toBe(1_500);
    expect(getJobProgress(ready, 0)).toEqual({
      elapsedMs: 30_000,
      remainingMs: 0,
      ratio: 1,
      isFinished: true,
    });
  });

  it('reports start failures in the documented order and allows exact funds', () => {
    const recipe = getRecipe('fried_egg');
    const stationDef = { type: StationType.STOVE, slots: 2 };
    const params = {
      station,
      stationDefinition: stationDef,
      recipe,
      playerLevel: 1,
      coins: 5,
      existingJobs: [] as CookingJob[],
    };
    expect(canStartCooking({ ...params, station: undefined })).toEqual({
      ok: false,
      reason: StartCookingFailure.UNKNOWN_STATION,
    });
    expect(canStartCooking({ ...params, stationDefinition: undefined })).toEqual({
      ok: false,
      reason: StartCookingFailure.NOT_A_STATION,
    });
    expect(
      canStartCooking({
        ...params,
        station: { ...station, status: StationStatus.BLOCKED },
        playerLevel: 0,
      }),
    ).toEqual({ ok: false, reason: StartCookingFailure.STATION_BLOCKED });
    expect(
      canStartCooking({
        ...params,
        station: { ...station, type: 'OVEN' as StationType },
      }),
    ).toEqual({ ok: false, reason: StartCookingFailure.WRONG_STATION_TYPE });
    expect(canStartCooking({ ...params, playerLevel: 0 })).toEqual({
      ok: false,
      reason: StartCookingFailure.RECIPE_LOCKED,
    });
    expect(
      canStartCooking({
        ...params,
        existingJobs: [job('one', 0), job('two', 1)],
        coins: 0,
      }),
    ).toEqual({ ok: false, reason: StartCookingFailure.NO_FREE_SLOT });
    expect(canStartCooking({ ...params, coins: 4 })).toEqual({
      ok: false,
      reason: StartCookingFailure.INSUFFICIENT_FUNDS,
    });
    expect(canStartCooking(params)).toEqual({ ok: true, slotIndex: 0 });
    expect(
      canStartCooking({
        ...params,
        existingJobs: [{ ...job('ready', 0), status: CookingStatus.READY }],
      }),
    ).toEqual({ ok: true, slotIndex: 1 });
    expect(
      canStartCooking({
        ...params,
        existingJobs: [
          { ...job('ready-a', 0), status: CookingStatus.READY },
          { ...job('ready-b', 1), status: CookingStatus.READY },
        ],
      }),
    ).toEqual({ ok: false, reason: StartCookingFailure.NO_FREE_SLOT });
    expect(
      canStartCooking({
        ...params,
        existingJobs: [job('occupied', 0)],
      }),
    ).toEqual({ ok: true, slotIndex: 1 });
  });

  it('snapshots duration and cost from the recipe', () => {
    const recipe = { ...getRecipe('fried_egg') } as RecipeDefinition;
    const created = createCookingJob({
      id: 'one',
      stationObjectId: 'stove-1',
      slotIndex: 0,
      recipe,
      now: 123,
    });
    recipe.cookTimeMs = 99;
    recipe.ingredientCost = 99;
    expect(created).toMatchObject({
      startedAt: 123,
      durationMs: 30_000,
      ingredientCostPaid: 5,
      status: CookingStatus.COOKING,
    });
  });
});
