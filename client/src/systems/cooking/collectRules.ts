import { DISH_STOCK_CAPACITY } from '../../constants/dishConstants';
import { getRecipe } from '../../data/recipeHelpers';
import type { RecipeId } from '../../data/recipes';
import type { CookingJob } from '../../types/cooking';
import { CookingStatus } from '../../types/cooking';
import { CollectFailure, type DishStock } from '../../types/dishes';
import { getJobReadyAt } from './cookingRules';

export function getDishStockCapacity(): number {
  return DISH_STOCK_CAPACITY;
}

export function getTotalDishCount(stock: Readonly<DishStock>): number {
  return Object.values(stock).reduce((total, count) => total + (count ?? 0), 0);
}

export function getFreeStockSpace(stock: Readonly<DishStock>, capacity: number): number {
  return Math.max(0, capacity - getTotalDishCount(stock));
}

export function getReadyJobs(jobs: ReadonlyArray<CookingJob>): CookingJob[] {
  return jobs
    .filter((job) => job.status === CookingStatus.READY)
    .sort(
      (first, second) =>
        getJobReadyAt(first) - getJobReadyAt(second) || first.id.localeCompare(second.id),
    );
}

export function canCollect(
  job: CookingJob | undefined,
  stock: Readonly<DishStock>,
  capacity: number,
): { ok: true } | { ok: false; reason: CollectFailure } {
  if (!job) return { ok: false, reason: CollectFailure.UNKNOWN_JOB };
  if (job.status !== CookingStatus.READY) return { ok: false, reason: CollectFailure.NOT_READY };
  if (getTotalDishCount(stock) >= capacity) return { ok: false, reason: CollectFailure.STOCK_FULL };
  return { ok: true };
}

export function planCollectAll(
  readyJobs: ReadonlyArray<CookingJob>,
  stock: Readonly<DishStock>,
  capacity: number,
): { toCollect: CookingJob[]; leftOnStove: CookingJob[]; failure: CollectFailure | null } {
  const space = getFreeStockSpace(stock, capacity);
  const orderedJobs = getReadyJobs(readyJobs);
  const toCollect = orderedJobs.slice(0, space);
  const leftOnStove = orderedJobs.slice(space);
  return {
    toCollect,
    leftOnStove,
    failure: leftOnStove.length > 0 ? CollectFailure.STOCK_FULL : null,
  };
}

export function describeCollectFailure(reason: CollectFailure): string {
  switch (reason) {
    case CollectFailure.UNKNOWN_JOB:
      return 'That dish is no longer on the stove';
    case CollectFailure.NOT_READY:
      return 'That dish is not ready yet';
    case CollectFailure.STOCK_FULL:
      return 'The dish counter is full';
  }
}

export function formatCollectSummary(collected: RecipeId[]): string {
  if (collected.length === 0) return 'No dishes collected';
  const counts = new Map<RecipeId, number>();
  for (const recipeId of collected) counts.set(recipeId, (counts.get(recipeId) ?? 0) + 1);
  const entries = [...counts.entries()];
  if (entries.length === 1) {
    const [recipeId, count] = entries[0];
    return count === 1
      ? `Collected ${getRecipe(recipeId).name}`
      : `Collected ${count}x ${getRecipe(recipeId).name}`;
  }
  const names = entries.slice(0, 2).map(([recipeId, count]) =>
    count === 1 ? getRecipe(recipeId).name : `${count}x ${getRecipe(recipeId).name}`,
  );
  const extraCount = entries.length - names.length;
  const details = extraCount > 0 ? `${names.join(', ')} and ${extraCount} more` : names.join(' and ');
  return `Collected ${collected.length} dishes: ${details}`;
}
