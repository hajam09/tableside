import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameEvents } from '../../constants/events';
import { eventBus } from '../EventBus';
import { StationStatus } from '../restaurant/StationModel';
import { CookingStatus, type CookingJob } from '../../types/cooking';
import { CollectFailure, type CollectBatchResult } from '../../types/dishes';
import { StationClickHandler } from './StationClickHandler';

function readyJob(): CookingJob {
  return {
    id: 'ready',
    stationObjectId: 'stove',
    slotIndex: 0,
    recipeId: 'fried_egg',
    startedAt: 0,
    durationMs: 30_000,
    ingredientCostPaid: 5,
    status: CookingStatus.READY,
  };
}

describe('StationClickHandler', () => {
  afterEach(() => eventBus.off(GameEvents.TOAST_REQUESTED));

  it('shows the blocked toast and does not collect', () => {
    const cooking = { getReadyJobsForStation: vi.fn(() => [readyJob()]), collectAtStation: vi.fn() };
    const handler = new StationClickHandler(
      cooking,
      { getStation: () => ({ status: StationStatus.BLOCKED }) },
      eventBus,
    );
    const toast = vi.fn();
    eventBus.on(GameEvents.TOAST_REQUESTED, toast);

    expect(handler.handleStationClick('stove')).toEqual({ type: 'BLOCKED' });
    expect(toast).toHaveBeenCalledWith({
      text: 'Clear the space in front of the stove',
      durationMs: 2_000,
    });
    expect(cooking.collectAtStation).not.toHaveBeenCalled();
  });

  it('collects READY dishes before opening the panel', () => {
    let hasReady = true;
    const collected: CollectBatchResult = {
      collected: [
        {
          success: true,
          jobId: 'ready',
          stationObjectId: 'stove',
          slotIndex: 0,
          recipeId: 'fried_egg',
        },
      ],
      leftOnStove: 0,
      failure: null,
    };
    const cooking = {
      getReadyJobsForStation: vi.fn(() => (hasReady ? [readyJob()] : [])),
      collectAtStation: vi.fn(() => {
        hasReady = false;
        return collected;
      }),
    };
    const handler = new StationClickHandler(
      cooking,
      { getStation: () => ({ status: StationStatus.READY }) },
      eventBus,
    );
    const toast = vi.fn();
    eventBus.on(GameEvents.TOAST_REQUESTED, toast);

    expect(handler.handleStationClick('stove')).toEqual({ type: 'COLLECTED', result: collected });
    expect(toast).toHaveBeenCalledWith({ text: 'Collected Fried Egg', durationMs: 2_000 });
    expect(handler.handleStationClick('stove')).toEqual({ type: 'OPEN_PANEL' });
  });

  it('reports a full stock and opens the panel when only cooking jobs remain', () => {
    const failed: CollectBatchResult = {
      collected: [],
      leftOnStove: 1,
      failure: CollectFailure.STOCK_FULL,
    };
    const cooking = {
      getReadyJobsForStation: vi.fn().mockReturnValueOnce([readyJob()]).mockReturnValueOnce([]),
      collectAtStation: vi.fn(() => failed),
    };
    const handler = new StationClickHandler(
      cooking,
      { getStation: () => ({ status: StationStatus.READY }) },
      eventBus,
    );
    const toast = vi.fn();
    eventBus.on(GameEvents.TOAST_REQUESTED, toast);

    expect(handler.handleStationClick('stove')).toEqual({ type: 'STOCK_FULL' });
    expect(toast).toHaveBeenCalledWith({ text: 'The dish counter is full', durationMs: 2_000 });
    expect(handler.handleStationClick('stove')).toEqual({ type: 'OPEN_PANEL' });
  });
});
