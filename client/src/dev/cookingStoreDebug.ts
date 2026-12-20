import { GameEvents } from '../constants/events';
import { eventBus } from '../systems/EventBus';
import type { GameStore } from '../systems/GameStore';
import type { CookingJob } from '../types/cooking';

declare module '../systems/GameStore' {
  interface GameStore {
    replaceCookingJobForDev(job: CookingJob): boolean;
  }
}

export function installCookingStoreDevMethod(store: GameStore): void {
  if (!import.meta.env.DEV) return;
  store.replaceCookingJobForDev = (job) => {
    const jobs = store.getAllCookingJobs();
    const existing = jobs.find((candidate) => candidate.id === job.id);
    if (!existing || existing.status !== job.status) return false;

    const state = store.getState();
    if (
      !store.replaceState({
        ...state,
        cooking: {
          jobs: state.cooking.jobs.map((candidate) =>
            candidate.id === job.id ? { ...job } : { ...candidate },
          ),
        },
      })
    ) {
      return false;
    }
    eventBus.emitSafely(GameEvents.COOKING_JOBS_CHANGED, {
      stationObjectId: job.stationObjectId,
    });
    return true;
  };
}
