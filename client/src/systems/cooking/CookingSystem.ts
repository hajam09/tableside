import { GameEvents } from '../../constants/events';
import { OFFLINE_FINISH_THRESHOLD_MS } from '../../constants/gameConstants';
import { getObjectDef } from '../../data/objects';
import { getRecipe } from '../../data/recipeHelpers';
import type { RecipeId } from '../../data/recipes';
import type { CookingJob, JobProgress, StartCookingResult } from '../../types/cooking';
import { StartCookingFailure } from '../../types/cooking';
import type { CollectBatchResult, CollectResult } from '../../types/dishes';
import { CollectFailure } from '../../types/dishes';
import { timeService, type TimeService } from '../TimeService';
import { BaseSystem } from '../BaseSystem';
import { eventBus } from '../EventBus';
import type { GameStore } from '../GameStore';
import type { StationModel } from '../restaurant/StationModel';
import {
  canStartCooking,
  createCookingJob,
  getJobProgress,
  getJobReadyAt,
  getJobsToFinish,
  getNextReadyAt,
} from './cookingRules';
import {
  canCollect,
  getDishStockCapacity,
  getReadyJobs,
  planCollectAll,
} from './collectRules';

/** Orchestrates cooking starts while keeping job progress derived from wall-clock timestamps. */
export class CookingSystem extends BaseSystem {
  override readonly runWhenPaused = true;
  private nextReadyAt: number | null = null;
  private listenersActive = false;

  private readonly handleJobsChanged = (): void => this.recomputeNextReadyAt();
  private readonly handleResume = (): void => {
    this.checkNow();
  };

  constructor(
    private readonly store: GameStore,
    private readonly stations: StationModel,
    private readonly time: TimeService = timeService,
  ) {
    super();
  }

  init(): void {
    if (!this.listenersActive) {
      eventBus.on(GameEvents.COOKING_JOBS_CHANGED, this.handleJobsChanged);
      eventBus.on(GameEvents.TAB_RESUMED, this.handleResume);
      eventBus.on(GameEvents.GAME_RESUMED, this.handleResume);
      this.listenersActive = true;
    }
    this.rebuildFromState();
  }

  update(): void {
    if (this.nextReadyAt !== null && this.time.now() >= this.nextReadyAt) {
      this.processFinishedJobs();
    }
  }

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

  collectJob(jobId: string): CollectResult {
    const job = this.store.getCookingJob(jobId);
    const decision = canCollect(job, this.store.getDishStock(), getDishStockCapacity());
    if (!decision.ok) return { success: false, jobId, reason: decision.reason };
    const result = this.store.collectCookingJob(jobId, getDishStockCapacity());
    this.recomputeNextReadyAt();
    return result;
  }

  getReadyJobsForStation(stationObjectId: string): CookingJob[] {
    return getReadyJobs(this.store.getCookingJobsForStation(stationObjectId));
  }

  getReadyJobCount(): number {
    return getReadyJobs(this.store.getAllCookingJobs()).length;
  }

  collectAtStation(stationObjectId: string): CollectBatchResult {
    return this.collectJobs(getReadyJobs(this.store.getCookingJobsForStation(stationObjectId)));
  }

  collectAll(): CollectBatchResult {
    return this.collectJobs(getReadyJobs(this.store.getAllCookingJobs()));
  }

  checkNow(): number {
    return this.processFinishedJobs();
  }

  processFinishedJobs(): number {
    const now = this.time.now();
    const dueJobs = getJobsToFinish(this.store.getAllCookingJobs(), now);
    let finishedCount = 0;
    const offlineJobs: CookingJob[] = [];
    let loggedError = false;

    for (const job of dueJobs) {
      try {
        if (!this.store.markCookingJobReady(job.id)) continue;
        finishedCount += 1;
        const readyAt = getJobReadyAt(job);
        const wasOffline = now - readyAt > OFFLINE_FINISH_THRESHOLD_MS;
        if (wasOffline) offlineJobs.push(job);
        eventBus.emitSafely(GameEvents.COOKING_FINISHED, {
          jobId: job.id,
          stationObjectId: job.stationObjectId,
          slotIndex: job.slotIndex,
          recipeId: job.recipeId,
          readyAt,
          detectedAt: now,
          wasOffline,
        });
      } catch (error) {
        if (import.meta.env.DEV && !loggedError) {
          console.error('[Cooking] Failed to process a finished job; continuing catch-up.', error);
          loggedError = true;
        }
      }
    }

    if (offlineJobs.length > 0) {
      eventBus.emitSafely(GameEvents.COOKING_CATCHUP, {
        count: offlineJobs.length,
        recipeIds: offlineJobs.map((job) => job.recipeId),
      });
    }
    this.recomputeNextReadyAt();
    return finishedCount;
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
    this.recomputeNextReadyAt();
    this.checkNow();
  }

  destroy(): void {
    if (!this.listenersActive) return;
    eventBus.off(GameEvents.COOKING_JOBS_CHANGED, this.handleJobsChanged);
    eventBus.off(GameEvents.TAB_RESUMED, this.handleResume);
    eventBus.off(GameEvents.GAME_RESUMED, this.handleResume);
    this.listenersActive = false;
  }

  private recomputeNextReadyAt(): void {
    this.nextReadyAt = getNextReadyAt(this.store.getAllCookingJobs());
  }

  private collectJobs(readyJobs: ReadonlyArray<CookingJob>): CollectBatchResult {
    const plan = planCollectAll(
      readyJobs,
      this.store.getDishStock(),
      getDishStockCapacity(),
    );
    const collected: CollectBatchResult['collected'] = [];
    let failure = plan.failure;

    for (let index = 0; index < plan.toCollect.length; index += 1) {
      const job = plan.toCollect[index];
      const result = this.collectJob(job.id);
      if (!result.success) {
        failure = result.reason;
        break;
      }
      collected.push(result);
    }

    this.recomputeNextReadyAt();
    return {
      collected,
      leftOnStove: readyJobs.length - collected.length,
      failure:
        failure ??
        (readyJobs.length > collected.length ? CollectFailure.STOCK_FULL : null),
    };
  }
}
