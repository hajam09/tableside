import { xpForLevel } from '../data/progression';
import { createInitialState } from '../data/initialState';
import { GameEvents } from '../constants/events';
import { eventBus } from './EventBus';
import { timeService } from './TimeService';
import type { DeepReadonly, GameState, PlacedObjectRecord } from '../types/gameState';
import { getObjectDef, ObjectCategory } from '../data/objects';

type Selector<T> = (state: GameState) => T;
type Listener<T> = (value: T, previous: T) => void;

/** Central immutable game state with typed actions and selector subscriptions. */
export class GameStore {
  private state: GameState;
  private readonly subscriptions = new Set<() => void>();

  constructor() {
    this.state = freezeState(createInitialState(timeService.now()));
  }

  getState(): DeepReadonly<GameState> {
    return this.state;
  }

  select<T>(selector: Selector<T>): T {
    return selector(this.state);
  }

  subscribe<T>(selector: Selector<T>, listener: Listener<T>): () => void {
    let previous = selector(this.state);
    const subscription = (): void => {
      const next = selector(this.state);
      if (!shallowEqual(next, previous)) {
        const oldValue = previous;
        previous = next;
        listener(next, oldValue);
      }
    };

    this.subscriptions.add(subscription);
    return () => this.subscriptions.delete(subscription);
  }

  addCoins(amount: number): void {
    if (!this.isValidAmount(amount) || amount === 0) {
      return;
    }
    const coins = this.state.player.coins + amount;
    this.updatePlayer({ coins });
    eventBus.emit(GameEvents.COINS_CHANGED, { coins, delta: amount });
  }

  spendCoins(amount: number): boolean {
    if (!this.isValidAmount(amount) || this.state.player.coins < amount) {
      return false;
    }
    if (amount === 0) {
      return true;
    }
    const coins = this.state.player.coins - amount;
    this.updatePlayer({ coins });
    eventBus.emit(GameEvents.COINS_CHANGED, { coins, delta: -amount });
    return true;
  }

  addPlacedObject(record: PlacedObjectRecord): boolean {
    if (!hasValidFacing(record)) {
      const message = `GameStore cannot add object "${record.id}" with an invalid facing.`;
      if (import.meta.env.DEV) throw new Error(message);
      console.warn(message);
      return false;
    }
    if (!record.id || this.state.restaurant.objects.some((object) => object.id === record.id)) {
      const message = `GameStore cannot add placed object with duplicate or empty id "${record.id}".`;
      if (import.meta.env.DEV) {
        throw new Error(message);
      }
      console.warn(message);
      return false;
    }
    this.updateRestaurant([...this.state.restaurant.objects, clonePlacedObject(record)]);
    return true;
  }

  removePlacedObject(id: string): boolean {
    const objects = this.state.restaurant.objects.filter((object) => object.id !== id);
    if (objects.length === this.state.restaurant.objects.length) {
      return false;
    }
    this.updateRestaurant(objects);
    return true;
  }

  getPlacedObject(id: string): DeepReadonly<PlacedObjectRecord> | undefined {
    return this.state.restaurant.objects.find((object) => object.id === id);
  }

  addXp(amount: number): void {
    if (!this.isValidAmount(amount) || amount === 0) {
      return;
    }

    let xp = this.state.player.xp + amount;
    let level = this.state.player.level;
    const oldLevel = level;
    while (xp >= xpForLevel(level)) {
      xp -= xpForLevel(level);
      level += 1;
    }

    this.updatePlayer({ xp, level });
    eventBus.emit(GameEvents.XP_CHANGED, { xp, delta: amount });
    if (level !== oldLevel) {
      eventBus.emit(GameEvents.LEVEL_UP, { level, delta: level - oldLevel });
    }
  }

  addGems(amount: number): void {
    if (!this.isValidAmount(amount) || amount === 0) {
      return;
    }
    const gems = this.state.player.gems + amount;
    this.updatePlayer({ gems });
    eventBus.emit(GameEvents.GEMS_CHANGED, { gems, delta: amount });
  }

  spendGems(amount: number): boolean {
    if (!this.isValidAmount(amount) || this.state.player.gems < amount) {
      return false;
    }
    if (amount === 0) {
      return true;
    }
    const gems = this.state.player.gems - amount;
    this.updatePlayer({ gems });
    eventBus.emit(GameEvents.GEMS_CHANGED, { gems, delta: -amount });
    return true;
  }

  replaceState(state: GameState): void {
    for (const record of state.restaurant.objects) {
      if (!hasValidFacing(record)) {
        throw new Error(`GameStore cannot restore object "${record.id}" with an invalid facing.`);
      }
    }
    this.state = freezeState(cloneState(state));
    this.notifySubscriptions();
  }

  reset(): void {
    this.state = freezeState(createInitialState(timeService.now()));
    this.notifySubscriptions();
  }

  private updatePlayer(player: Partial<GameState['player']>): void {
    this.state = freezeState({
      ...this.state,
      player: { ...this.state.player, ...player },
    });
    this.notifySubscriptions();
  }

  private updateRestaurant(objects: PlacedObjectRecord[]): void {
    this.state = freezeState({
      ...this.state,
      restaurant: { objects },
    });
    this.notifySubscriptions();
  }

  private notifySubscriptions(): void {
    for (const subscription of [...this.subscriptions]) {
      subscription();
    }
  }

  private isValidAmount(amount: number): boolean {
    if (Number.isInteger(amount) && amount >= 0) {
      return true;
    }
    const message = `GameStore action amount must be a non-negative integer; received ${amount}.`;
    if (import.meta.env.DEV) {
      throw new Error(message);
    }
    console.warn(message);
    return false;
  }
}

function hasValidFacing(record: PlacedObjectRecord): boolean {
  const definition = getObjectDef(record.defId);
  const requiresFacing =
    definition.category === ObjectCategory.CHAIR || definition.category === ObjectCategory.STOVE;
  return requiresFacing ? record.facing !== null : record.facing === null;
}

function shallowEqual<T>(first: T, second: T): boolean {
  if (Object.is(first, second)) {
    return true;
  }
  if (
    first === null ||
    second === null ||
    typeof first !== 'object' ||
    typeof second !== 'object'
  ) {
    return false;
  }

  const firstRecord = first as Record<string, unknown>;
  const secondRecord = second as Record<string, unknown>;
  const firstKeys = Object.keys(firstRecord);
  const secondKeys = Object.keys(secondRecord);
  return (
    firstKeys.length === secondKeys.length &&
    firstKeys.every((key) => Object.hasOwn(secondRecord, key) && firstRecord[key] === secondRecord[key])
  );
}

function cloneState(state: GameState): GameState {
  return {
    player: { ...state.player },
    meta: { ...state.meta },
    restaurant: { objects: state.restaurant.objects.map(clonePlacedObject) },
  };
}

function freezeState(state: GameState): GameState {
  Object.freeze(state.player);
  Object.freeze(state.meta);
  for (const object of state.restaurant.objects) {
    Object.freeze(object.origin);
    Object.freeze(object);
  }
  Object.freeze(state.restaurant.objects);
  Object.freeze(state.restaurant);
  return Object.freeze(state);
}

function clonePlacedObject(record: PlacedObjectRecord): PlacedObjectRecord {
  return { ...record, origin: { ...record.origin } };
}
