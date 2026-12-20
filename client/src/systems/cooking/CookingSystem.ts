import { GameEvents } from '../../constants/events';
import { getObjectDef } from '../../data/objects';
import { getRecipe } from '../../data/recipeHelpers';
import type { RecipeId } from '../../data/recipes';
import type { CookingJob, JobProgress, StartCookingResult } from '../../types/cooking';
import { StartCookingFailure } from '../../types/cooking';
import { timeService, type TimeService } from '../TimeService';
import { BaseSystem } from '../BaseSystem';
import { eventBus } from '../EventBus';
import type { GameStore } from '../GameStore';
import type { StationModel } from '../restaurant/StationModel';
import { canStartCooking, createCookingJob, getJobProgress } from './cookingRules';

/** Orchestrates cooking starts while keeping job progress derived from wall-clock timestamps. */
export class CookingSystem extends BaseSystem {
  constructor(
    private readonly store: GameStore,
    private readonly stations: StationModel,
    private readonly time: TimeService = timeService,
  ) {
    super();
  }

  init(): void {
    this.rebuildFromState();
  }

  update(): void {}

  startCooking(stationObjectId: string, recipeId: RecipeId): StartCookingResult {
    const station = this.stations.getStation(stationObjectId);
    const stationRecord = this.store.getPlacedObject(stationObjectId);
    const stationDefinition = stationRecord ? getObjectDef(stationRecord.defId).station : undefined;
    const recipe = getRecipe(recipeId);
    const existingJobs = this.store.getCookingJobsForStation(stationObjectId);
    const decision = canStartCooking({
      station,
      stationDefinition,
      recipe,
      playerLevel: this.store.getState().player.level,
      coins: this.store.getState().player.coins,
      existingJobs,
    });
    if (!decision.ok) return { success: false, reason: decision.reason };
    if (!this.store.spendCoins(recipe.ingredientCost)) {
      return { success: false, reason: StartCookingFailure.INSUFFICIENT_FUNDS };
    }

    const job = createCookingJob({
      id: crypto.randomUUID(),
      stationObjectId,
      slotIndex: decision.slotIndex,
      recipe,
      now: this.time.now(),
    });
    if (!this.store.addCookingJob(job)) {
      this.store.reverseCoinSpend(recipe.ingredientCost);
      return { success: false, reason: StartCookingFailure.NO_FREE_SLOT };
    }

    eventBus.emit(GameEvents.COOKING_STARTED, {
      jobId: job.id,
      stationObjectId: job.stationObjectId,
      slotIndex: job.slotIndex,
      recipeId: job.recipeId,
      startedAt: job.startedAt,
      durationMs: job.durationMs,
    });
    return { success: true, job };
  }

  getJobsForStation(stationObjectId: string): ReadonlyArray<CookingJob> {
    return this.store.getCookingJobsForStation(stationObjectId);
  }

  getFreeSlots(stationObjectId: string): number[] {
    const station = this.stations.getStation(stationObjectId);
    const record = this.store.getPlacedObject(stationObjectId);
    const slots = record ? getObjectDef(record.defId).station?.slots ?? 0 : 0;
    const jobs = this.store.getCookingJobsForStation(stationObjectId);
    const occupied = new Set(jobs.map((job) => job.slotIndex));
    const freeSlots: number[] = [];
    for (let slot = 0; slot < slots; slot += 1) {
      if (!occupied.has(slot)) freeSlots.push(slot);
    }
    return station ? freeSlots : [];
  }

  getProgress(jobId: string): JobProgress | null {
    const job = this.store.getCookingJob(jobId);
    return job ? getJobProgress(job, this.time.now()) : null;
  }

  clearJobs(): void {
    for (const job of [...this.store.getAllCookingJobs()]) this.store.removeCookingJob(job.id);
  }

  rebuildFromState(): void {
    const placedIds = new Set(this.store.getState().restaurant.objects.map((record) => record.id));
    for (const job of [...this.store.getAllCookingJobs()]) {
      const record = placedIds.has(job.stationObjectId)
        ? this.store.getPlacedObject(job.stationObjectId)
        : undefined;
      if (!record || !getObjectDef(record.defId).station) {
        if (import.meta.env.DEV) {
          console.warn(
            `[Cooking] Dropping job "${job.id}" because station "${job.stationObjectId}" is missing.`,
          );
        }
        this.store.removeCookingJob(job.id);
      }
    }
  }

  destroy(): void {}
}
