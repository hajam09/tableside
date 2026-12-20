import type { RecipeDefinition } from '../../types/recipes';
import {
  CookingStatus,
  StartCookingFailure,
  type CookingJob,
  type JobProgress,
} from '../../types/cooking';
import type { Station } from '../restaurant/StationModel';
import { StationStatus } from '../restaurant/StationModel';
import type { StationType } from '../../data/objects';

export function getFreeSlotIndex(
  slots: number,
  jobs: ReadonlyArray<CookingJob>,
): number | null {
  const occupied = new Set(
    jobs.filter((job) => job.slotIndex >= 0 && job.slotIndex < slots).map((job) => job.slotIndex),
  );
  for (let index = 0; index < slots; index += 1) {
    if (!occupied.has(index)) return index;
  }
  return null;
}

export function getJobProgress(job: CookingJob, now: number): JobProgress {
  if (job.status === CookingStatus.READY) {
    return { elapsedMs: job.durationMs, remainingMs: 0, ratio: 1, isFinished: true };
  }
  const elapsedMs = Math.max(0, now - job.startedAt);
  const remainingMs = Math.max(0, job.durationMs - elapsedMs);
  const isFinished = now >= job.startedAt + job.durationMs;
  return {
    elapsedMs: Math.min(elapsedMs, job.durationMs),
    remainingMs,
    ratio: Math.min(1, Math.max(0, elapsedMs / job.durationMs)),
    isFinished,
  };
}

export function getJobReadyAt(job: CookingJob): number {
  return job.startedAt + job.durationMs;
}

export function isJobFinished(job: CookingJob, now: number): boolean {
  return now >= getJobReadyAt(job);
}

export function getNextReadyAt(jobs: ReadonlyArray<CookingJob>): number | null {
  let nextReadyAt: number | null = null;
  for (const job of jobs) {
    if (job.status !== CookingStatus.COOKING) continue;
    const readyAt = getJobReadyAt(job);
    if (nextReadyAt === null || readyAt < nextReadyAt) nextReadyAt = readyAt;
  }
  return nextReadyAt;
}

export function getJobsToFinish(jobs: ReadonlyArray<CookingJob>, now: number): CookingJob[] {
  return jobs
    .filter((job) => job.status === CookingStatus.COOKING && isJobFinished(job, now))
    .sort((first, second) =>
      getJobReadyAt(first) - getJobReadyAt(second) || first.id.localeCompare(second.id),
    );
}

export function getTimeSinceReady(job: CookingJob, now: number): number {
  return Math.max(0, now - getJobReadyAt(job));
}

export function canStartCooking(params: {
  station: Station | undefined;
  stationDefinition: { type: StationType; slots: number } | undefined;
  recipe: RecipeDefinition;
  playerLevel: number;
  coins: number;
  existingJobs: ReadonlyArray<CookingJob>;
}): { ok: true; slotIndex: number } | { ok: false; reason: StartCookingFailure } {
  if (!params.station) return { ok: false, reason: StartCookingFailure.UNKNOWN_STATION };
  if (!params.stationDefinition) return { ok: false, reason: StartCookingFailure.NOT_A_STATION };
  if (params.station.status === StationStatus.BLOCKED) {
    return { ok: false, reason: StartCookingFailure.STATION_BLOCKED };
  }
  if (params.recipe.stationType !== params.station.type) {
    return { ok: false, reason: StartCookingFailure.WRONG_STATION_TYPE };
  }
  if (params.playerLevel < params.recipe.unlockLevel) {
    return { ok: false, reason: StartCookingFailure.RECIPE_LOCKED };
  }
  // READY jobs deliberately keep occupying their burners until RG-14 adds collection.
  const slotIndex = getFreeSlotIndex(params.stationDefinition.slots, params.existingJobs);
  if (slotIndex === null) return { ok: false, reason: StartCookingFailure.NO_FREE_SLOT };
  if (params.coins < params.recipe.ingredientCost) {
    return { ok: false, reason: StartCookingFailure.INSUFFICIENT_FUNDS };
  }
  return { ok: true, slotIndex };
}

export function createCookingJob(params: {
  id: string;
  stationObjectId: string;
  slotIndex: number;
  recipe: RecipeDefinition;
  now: number;
}): CookingJob {
  return {
    id: params.id,
    stationObjectId: params.stationObjectId,
    slotIndex: params.slotIndex,
    recipeId: params.recipe.id as CookingJob['recipeId'],
    startedAt: params.now,
    durationMs: params.recipe.cookTimeMs,
    ingredientCostPaid: params.recipe.ingredientCost,
    status: CookingStatus.COOKING,
  };
}

export function describeStartFailure(reason: StartCookingFailure): string {
  switch (reason) {
    case StartCookingFailure.UNKNOWN_STATION:
      return 'Stove not found';
    case StartCookingFailure.NOT_A_STATION:
      return 'This object cannot cook';
    case StartCookingFailure.STATION_BLOCKED:
      return 'Clear the space in front of the stove';
    case StartCookingFailure.WRONG_STATION_TYPE:
      return 'This dish needs a different station';
    case StartCookingFailure.RECIPE_LOCKED:
      return 'Reach a higher level to cook this';
    case StartCookingFailure.NO_FREE_SLOT:
      return 'No free burner';
    case StartCookingFailure.INSUFFICIENT_FUNDS:
      return 'Not enough coins';
  }
}
