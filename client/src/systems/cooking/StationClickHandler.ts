import { GameEvents } from '../../constants/events';
import type { GameEventPayloads } from '../../constants/events';
import type { CollectBatchResult } from '../../types/dishes';
import { StationStatus } from '../restaurant/StationModel';
import { eventBus } from '../EventBus';
import type { CookingSystem } from './CookingSystem';
import { formatCollectSummary } from './collectRules';

export type StationClickOutcome =
  | { type: 'BLOCKED' }
  | { type: 'COLLECTED'; result: CollectBatchResult }
  | { type: 'STOCK_FULL' }
  | { type: 'OPEN_PANEL' };

type EventEmitter = {
  emit<E extends GameEvents>(event: E, payload: GameEventPayloads[E]): boolean;
};

export class StationClickHandler {
  constructor(
    private readonly cooking: Pick<CookingSystem, 'getReadyJobsForStation' | 'collectAtStation'>,
    private readonly stations: { getStation(id: string): { status: StationStatus } | undefined },
    private readonly events: EventEmitter = eventBus,
  ) {}

  handleStationClick(stationObjectId: string): StationClickOutcome {
    const station = this.stations.getStation(stationObjectId);
    if (!station || station.status !== StationStatus.READY) {
      this.toast('Clear the space in front of the stove');
      return { type: 'BLOCKED' };
    }

    if (this.cooking.getReadyJobsForStation(stationObjectId).length === 0) {
      return { type: 'OPEN_PANEL' };
    }
    // Keep the classic click-to-collect behavior; a later click opens the recipe panel.
    const result = this.cooking.collectAtStation(stationObjectId);
    if (result.collected.length > 0) {
      const text =
        result.leftOnStove > 0
          ? `Collected ${result.collected.length}, counter is full`
          : formatCollectSummary(result.collected.map((dish) => dish.recipeId));
      this.toast(text);
      return { type: 'COLLECTED', result };
    }
    if (result.failure) {
      this.toast('The dish counter is full');
      return { type: 'STOCK_FULL' };
    }
    return { type: 'OPEN_PANEL' };
  }

  private toast(text: string): void {
    this.events.emit(GameEvents.TOAST_REQUESTED, { text, durationMs: 2_000 });
  }
}
