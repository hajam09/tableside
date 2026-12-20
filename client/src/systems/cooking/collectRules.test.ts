import { describe, expect, it } from 'vitest';
import { getRecipe } from '../../data/recipeHelpers';
import { CookingStatus, type CookingJob } from '../../types/cooking';
import { CollectFailure } from '../../types/dishes';
import {
  canCollect,
  formatCollectSummary,
  getDishStockCapacity,
  getFreeStockSpace,
  getReadyJobs,
  getTotalDishCount,
  planCollectAll,
} from './collectRules';

function job(
  id: string,
  recipeId: CookingJob['recipeId'],
  startedAt: number,
  status = CookingStatus.READY,
): CookingJob {
  return {
    id,
    stationObjectId: 'stove',
    slotIndex: 0,
    recipeId,
    startedAt,
    durationMs: 1_000,
    ingredientCostPaid: 0,
    status,
  };
}

describe('dish collection rules', () => {
  it('gets total dish count, free capacity and current capacity', () => {
    expect(getDishStockCapacity()).toBe(24);
    expect(getTotalDishCount({ fried_egg: 2, buttered_toast: 3 })).toBe(5);
    expect(getFreeStockSpace({ fried_egg: 2 }, 5)).toBe(3);
    expect(getFreeStockSpace({ fried_egg: 5 }, 5)).toBe(0);
  });

  it('checks collection failures in order', () => {
    expect(canCollect(undefined, {}, 0)).toEqual({
      ok: false,
      reason: CollectFailure.UNKNOWN_JOB,
    });
    expect(canCollect(job('cooking', 'fried_egg', 0, CookingStatus.COOKING), {}, 0)).toEqual({
      ok: false,
      reason: CollectFailure.NOT_READY,
    });
    expect(canCollect(job('ready', 'fried_egg', 0), { fried_egg: 2 }, 2)).toEqual({
      ok: false,
      reason: CollectFailure.STOCK_FULL,
    });
    expect(canCollect(job('ready', 'fried_egg', 0), { fried_egg: 1 }, 2)).toEqual({ ok: true });
    expect(canCollect(job('ready', 'fried_egg', 0), { fried_egg: 1 }, 1)).toEqual({
      ok: false,
      reason: CollectFailure.STOCK_FULL,
    });
  });

  it('sorts READY jobs by ready time and id and excludes cooking jobs', () => {
    const jobs = [
      job('later', 'fried_egg', 2_000),
      job('b', 'fried_egg', 1_000),
      job('a', 'fried_egg', 1_000),
      job('cooking', 'fried_egg', 0, CookingStatus.COOKING),
    ];
    expect(getReadyJobs(jobs).map(({ id }) => id)).toEqual(['a', 'b', 'later']);
  });

  it('plans oldest-first, leaving excess READY jobs on the stove', () => {
    const jobs = [
      job('late', 'fried_egg', 2_000),
      job('early', 'buttered_toast', 0),
      job('middle', 'tomato_soup', 1_000),
    ];
    expect(planCollectAll([], {}, 24)).toEqual({
      toCollect: [],
      leftOnStove: [],
      failure: null,
    });
    expect(planCollectAll(jobs, {}, 3).toCollect.map(({ id }) => id)).toEqual([
      'early',
      'middle',
      'late',
    ]);
    expect(planCollectAll(jobs, {}, 2)).toEqual({
      toCollect: [jobs[1], jobs[2]],
      leftOnStove: [jobs[0]],
      failure: CollectFailure.STOCK_FULL,
    });
    expect(planCollectAll(jobs, {}, 0)).toMatchObject({
      toCollect: [],
      leftOnStove: [jobs[1], jobs[2], jobs[0]],
      failure: CollectFailure.STOCK_FULL,
    });
    expect(planCollectAll(jobs, { fried_egg: 24 }, 24)).toMatchObject({
      toCollect: [],
      failure: CollectFailure.STOCK_FULL,
    });
  });

  it('formats one recipe, multiples and mixed recipes with bounded names', () => {
    expect(formatCollectSummary(['fried_egg'])).toBe('Collected Fried Egg');
    expect(formatCollectSummary(['fried_egg', 'fried_egg'])).toBe('Collected 2x Fried Egg');
    expect(formatCollectSummary(['fried_egg', 'buttered_toast'])).toBe(
      'Collected 2 dishes: Fried Egg and Buttered Toast',
    );
    expect(
      formatCollectSummary(['fried_egg', 'buttered_toast', 'tomato_soup']),
    ).toBe('Collected 3 dishes: Fried Egg, Buttered Toast and 1 more');
    expect(getRecipe('fried_egg').name).toBe('Fried Egg');
  });
});
