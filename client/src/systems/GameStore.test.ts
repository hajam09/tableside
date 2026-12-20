import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameEvents } from '../constants/events';
import { eventBus } from './EventBus';
import { GameStore } from './GameStore';
import { Direction } from '../utils/direction';

describe('GameStore', () => {
  let store: GameStore;

  beforeEach(() => {
    store = new GameStore();
  });

  it('adds and spends coins with change events', () => {
    const changes: Array<{ coins: number; delta: number }> = [];
    const listener = (payload: { coins: number; delta: number }): void => {
      changes.push(payload);
    };
    eventBus.on(GameEvents.COINS_CHANGED, listener);

    store.addCoins(25);
    expect(store.getState().player.coins).toBe(525);
    expect(store.spendCoins(100)).toBe(true);
    expect(store.getState().player.coins).toBe(425);
    expect(changes).toEqual([
      { coins: 525, delta: 25 },
      { coins: 425, delta: -100 },
    ]);

    eventBus.off(GameEvents.COINS_CHANGED, listener);
  });

  it('does not change state or emit an event when funds are insufficient', () => {
    const listener = vi.fn();
    eventBus.on(GameEvents.COINS_CHANGED, listener);
    const state = store.getState();

    expect(store.spendCoins(501)).toBe(false);
    expect(store.getState()).toBe(state);
    expect(listener).not.toHaveBeenCalled();

    eventBus.off(GameEvents.COINS_CHANGED, listener);
  });

  it('rejects invalid amounts in development', () => {
    expect(() => store.addCoins(-1)).toThrow(/non-negative integer/);
    expect(() => store.addXp(Number.NaN)).toThrow(/non-negative integer/);
    expect(() => store.addGems(1.5)).toThrow(/non-negative integer/);
    expect(store.getState().player.coins).toBe(500);
  });

  it('supports multiple level-ups from a single XP gain', () => {
    const levelEvents: Array<{ level: number; delta: number }> = [];
    const listener = (payload: { level: number; delta: number }): void => {
      levelEvents.push(payload);
    };
    eventBus.on(GameEvents.LEVEL_UP, listener);

    store.addXp(903);

    expect(store.getState().player).toMatchObject({ level: 4, xp: 0 });
    expect(levelEvents).toEqual([{ level: 4, delta: 3 }]);
    eventBus.off(GameEvents.LEVEL_UP, listener);
  });

  it('adds and removes placed objects and rejects duplicate ids', () => {
    const record = {
      id: 'table-1',
      defId: 'table_small' as const,
      origin: { col: 5, row: 5 },
      orientation: 0 as const,
      facing: null,
    };

    expect(store.addPlacedObject(record)).toBe(true);
    expect(store.getPlacedObject(record.id)).toEqual(record);
    expect(() => store.addPlacedObject(record)).toThrow(/duplicate or empty id/);
    expect(store.getState().restaurant.objects).toHaveLength(5);
    expect(store.removePlacedObject(record.id)).toBe(true);
    expect(store.removePlacedObject(record.id)).toBe(false);
    expect(store.getPlacedObject(record.id)).toBeUndefined();
    expect(store.getState().restaurant.objects).toHaveLength(4);
  });

  it('requires facings for stations and chairs, and null facing for decor', () => {
    expect(() =>
      store.addPlacedObject({
        id: 'stove-null-facing',
        defId: 'stove_basic',
        origin: { col: 3, row: 3 },
        orientation: 0,
        facing: null,
      }),
    ).toThrow(/invalid facing/);
    expect(() =>
      store.addPlacedObject({
        id: 'chair-null-facing',
        defId: 'chair_basic',
        origin: { col: 4, row: 5 },
        orientation: 0,
        facing: null,
      }),
    ).toThrow(/invalid facing/);
    expect(() =>
      store.addPlacedObject({
        id: 'decor-facing',
        defId: 'plant_small',
        origin: { col: 6, row: 5 },
        orientation: 0,
        facing: Direction.SE,
      }),
    ).toThrow(/invalid facing/);
    expect(store.getState().restaurant.objects).toHaveLength(4);
  });

  it('notifies only when the selected value changes and supports unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = store.subscribe((state) => state.player.coins, listener);

    store.addXp(10);
    expect(listener).not.toHaveBeenCalled();
    store.addCoins(10);
    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith(510, 500);

    unsubscribe();
    store.addCoins(10);
    expect(listener).toHaveBeenCalledOnce();
  });
});
