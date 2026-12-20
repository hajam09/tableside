import { MAX_LEVEL } from '../constants/gameConstants';
import { GameEvents } from '../constants/events';
import { createInitialState } from '../data/initialState';
import { xpForLevel } from '../data/progression';
import { OBJECT_CATALOG, getObjectDef, ObjectCategory } from '../data/objects';
import type { ObjectDefId } from '../data/objects';
import type { DeepReadonly, GameState, PlacedObjectRecord, PlayerStats } from '../types/gameState';
import type { CookingJob } from '../types/cooking';
import { CookingStatus } from '../types/cooking';
import { RECIPE_IDS } from '../data/recipes';
import type { RecipeId } from '../data/recipes';
import type { CollectResult, DishStock } from '../types/dishes';
import { CollectFailure } from '../types/dishes';
import { eventBus } from './EventBus';
import { timeService } from './TimeService';
import { validateGameState } from './stateValidation';
import { getDishStockCapacity } from './cooking/collectRules';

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
    if (!this.isValidAmount(amount) || amount === 0) return;
    const coins = this.state.player.coins + amount;
    this.update({
      ...this.state,
      player: { ...this.state.player, coins },
      stats: { ...this.state.stats, totalCoinsEarned: this.state.stats.totalCoinsEarned + amount },
    });
    eventBus.emit(GameEvents.COINS_CHANGED, { coins, delta: amount });
  }

  spendCoins(amount: number): boolean {
    if (!this.isValidAmount(amount) || this.state.player.coins < amount) return false;
    if (amount === 0) return true;
    const coins = this.state.player.coins - amount;
    this.update({
      ...this.state,
      player: { ...this.state.player, coins },
      stats: { ...this.state.stats, totalCoinsSpent: this.state.stats.totalCoinsSpent + amount },
    });
    eventBus.emit(GameEvents.COINS_CHANGED, { coins, delta: -amount });
    return true;
  }

  /** Reverses a just-completed spend without counting the refund as earned coins. */
  reverseCoinSpend(amount: number): void {
    if (!this.isValidAmount(amount) || amount === 0) return;
    const spent = Math.min(amount, this.state.stats.totalCoinsSpent);
    const coins = this.state.player.coins + amount;
    this.update({
      ...this.state,
      player: { ...this.state.player, coins },
      stats: { ...this.state.stats, totalCoinsSpent: this.state.stats.totalCoinsSpent - spent },
    });
    eventBus.emit(GameEvents.COINS_CHANGED, { coins, delta: amount });
  }

  addGems(amount: number): void {
    if (!this.isValidAmount(amount) || amount === 0) return;
    const gems = this.state.player.gems + amount;
    this.update({ ...this.state, player: { ...this.state.player, gems } });
    eventBus.emit(GameEvents.GEMS_CHANGED, { gems, delta: amount });
  }

  spendGems(amount: number): boolean {
    if (!this.isValidAmount(amount) || this.state.player.gems < amount) return false;
    if (amount === 0) return true;
    const gems = this.state.player.gems - amount;
    this.update({ ...this.state, player: { ...this.state.player, gems } });
    eventBus.emit(GameEvents.GEMS_CHANGED, { gems, delta: -amount });
    return true;
  }

  addXp(amount: number): void {
    if (!this.isValidAmount(amount) || amount === 0) return;
    const previousLevel = this.state.player.level;
    let level = previousLevel;
    let xp = level === MAX_LEVEL ? 0 : this.state.player.xp + amount;
    while (level < MAX_LEVEL && xp >= xpForLevel(level)) {
      xp -= xpForLevel(level);
      level += 1;
    }
    if (level === MAX_LEVEL) xp = 0;
    this.update({
      ...this.state,
      player: { ...this.state.player, xp, level },
      stats: { ...this.state.stats, totalXpEarned: this.state.stats.totalXpEarned + amount },
    });
    eventBus.emit(GameEvents.XP_CHANGED, { xp, delta: amount });
    if (level !== previousLevel) {
      eventBus.emit(GameEvents.LEVEL_UP, { level, delta: level - previousLevel });
    }
  }

  addInventoryObject(defId: ObjectDefId, count = 1): void {
    if (!this.isKnownObject(defId) || !this.isValidAmount(count) || count === 0) return;
    const previousCount = this.state.inventory.objects[defId] ?? 0;
    const nextCount = previousCount + count;
    this.update({
      ...this.state,
      inventory: {
        objects: { ...this.state.inventory.objects, [defId]: nextCount },
      },
    });
    eventBus.emit(GameEvents.INVENTORY_CHANGED, { defId, count: nextCount, delta: count });
  }

  removeInventoryObject(defId: ObjectDefId, count = 1): boolean {
    if (!this.isKnownObject(defId) || !this.isValidAmount(count)) return false;
    const previousCount = this.state.inventory.objects[defId] ?? 0;
    if (previousCount < count) return false;
    if (count === 0) return true;
    const nextCount = previousCount - count;
    const objects = { ...this.state.inventory.objects };
    if (nextCount === 0) delete objects[defId];
    else objects[defId] = nextCount;
    this.update({ ...this.state, inventory: { objects } });
    eventBus.emit(GameEvents.INVENTORY_CHANGED, { defId, count: nextCount, delta: -count });
    return true;
  }

  getInventoryCount(defId: ObjectDefId): number {
    return this.state.inventory.objects[defId] ?? 0;
  }

  setRestaurantName(name: string): boolean {
    if (typeof name !== 'string') return false;
    const restaurantName = name.trim().replace(/\s+/g, ' ');
    if (restaurantName.length < 1 || restaurantName.length > 24) return false;
    this.update({ ...this.state, profile: { restaurantName } });
    eventBus.emit(GameEvents.PROFILE_CHANGED, { restaurantName });
    return true;
  }

  incrementStat(key: keyof PlayerStats, amount = 1): void {
    if (!this.isValidStatKey(key) || !this.isValidAmount(amount) || amount === 0) return;
    this.update({
      ...this.state,
      stats: { ...this.state.stats, [key]: this.state.stats[key] + amount },
    });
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
      if (import.meta.env.DEV) throw new Error(message);
      console.warn(message);
      return false;
    }
    this.update({
      ...this.state,
      restaurant: {
        objects: [...this.state.restaurant.objects, clonePlacedObject(record)],
      },
    });
    return true;
  }

  removePlacedObject(id: string): boolean {
    const objects = this.state.restaurant.objects.filter((object) => object.id !== id);
    if (objects.length === this.state.restaurant.objects.length) return false;
    this.update({ ...this.state, restaurant: { objects } });
    return true;
  }

  getPlacedObject(id: string): DeepReadonly<PlacedObjectRecord> | undefined {
    return this.state.restaurant.objects.find((object) => object.id === id);
  }

  addCookingJob(job: CookingJob): boolean {
    if (
      !job.id ||
      !RECIPE_IDS.includes(job.recipeId) ||
      job.status !== CookingStatus.COOKING ||
      !Number.isInteger(job.slotIndex) ||
      job.slotIndex < 0 ||
      this.state.cooking.jobs.some(
        (existing) =>
          existing.id === job.id ||
          (existing.stationObjectId === job.stationObjectId &&
            existing.slotIndex === job.slotIndex),
      )
    ) {
      return false;
    }
    this.update({
      ...this.state,
      cooking: { jobs: [...this.state.cooking.jobs, { ...job }] },
    });
    eventBus.emitSafely(GameEvents.COOKING_JOBS_CHANGED, { stationObjectId: job.stationObjectId });
    // Dishes count when their jobs transition to READY, not when cooking starts.
    return true;
  }

  markCookingJobReady(id: string): boolean {
    const job = this.state.cooking.jobs.find(
      (candidate) => candidate.id === id && candidate.status === CookingStatus.COOKING,
    );
    if (!job) return false;
    this.update({
      ...this.state,
      stats: { ...this.state.stats, dishesCooked: this.state.stats.dishesCooked + 1 },
      cooking: {
        jobs: this.state.cooking.jobs.map((candidate) =>
          candidate.id === id ? { ...candidate, status: CookingStatus.READY } : candidate,
        ),
      },
    });
    eventBus.emitSafely(GameEvents.COOKING_JOBS_CHANGED, { stationObjectId: job.stationObjectId });
    return true;
  }

  collectCookingJob(id: string, capacity: number): CollectResult {
    const job = this.state.cooking.jobs.find((candidate) => candidate.id === id);
    if (!job) return { success: false, reason: CollectFailure.UNKNOWN_JOB, jobId: id };
    if (job.status !== CookingStatus.READY) {
      return { success: false, reason: CollectFailure.NOT_READY, jobId: id };
    }
    if (this.getTotalDishCount() >= capacity) {
      return { success: false, reason: CollectFailure.STOCK_FULL, jobId: id };
    }

    const count = (this.state.dishes.stock[job.recipeId] ?? 0) + 1;
    const stock = { ...this.state.dishes.stock, [job.recipeId]: count };
    const result = {
      success: true as const,
      jobId: job.id,
      stationObjectId: job.stationObjectId,
      slotIndex: job.slotIndex,
      recipeId: job.recipeId,
    };
    this.update({
      ...this.state,
      cooking: {
        jobs: this.state.cooking.jobs.filter((candidate) => candidate.id !== id),
      },
      dishes: { stock },
    });
    const total = this.getTotalDishCount();
    eventBus.emitSafely(GameEvents.DISH_COLLECTED, result);
    eventBus.emitSafely(GameEvents.COOKING_JOBS_CHANGED, { stationObjectId: job.stationObjectId });
    eventBus.emitSafely(GameEvents.DISH_STOCK_CHANGED, {
      recipeId: job.recipeId,
      count,
      delta: 1,
      total,
    });
    // dishesCooked was counted when the job finished; dishesServed is for RG-20.
    return result;
  }

  removeDishFromStock(recipeId: RecipeId, count = 1): boolean {
    if (!this.isKnownRecipe(recipeId) || !this.isValidAmount(count)) return false;
    const previousCount = this.state.dishes.stock[recipeId] ?? 0;
    if (previousCount < count) return false;
    if (count === 0) return true;
    const nextCount = previousCount - count;
    const stock = { ...this.state.dishes.stock };
    if (nextCount === 0) delete stock[recipeId];
    else stock[recipeId] = nextCount;
    this.update({ ...this.state, dishes: { stock } });
    eventBus.emitSafely(GameEvents.DISH_STOCK_CHANGED, {
      recipeId,
      count: nextCount,
      delta: -count,
      total: this.getTotalDishCount(),
    });
    return true;
  }

  addDishToStock(recipeId: RecipeId, count = 1, capacity = getDishStockCapacity()): boolean {
    if (!this.isKnownRecipe(recipeId) || !this.isValidAmount(count)) return false;
    if (this.getTotalDishCount() + count > capacity) return false;
    if (count === 0) return true;
    const nextCount = (this.state.dishes.stock[recipeId] ?? 0) + count;
    this.update({
      ...this.state,
      dishes: { stock: { ...this.state.dishes.stock, [recipeId]: nextCount } },
    });
    eventBus.emitSafely(GameEvents.DISH_STOCK_CHANGED, {
      recipeId,
      count: nextCount,
      delta: count,
      total: this.getTotalDishCount(),
    });
    return true;
  }

  getDishCount(recipeId: RecipeId): number {
    return this.state.dishes.stock[recipeId] ?? 0;
  }

  getTotalDishCount(): number {
    return Object.values(this.state.dishes.stock).reduce((total, count) => total + (count ?? 0), 0);
  }

  getDishStock(): Readonly<DishStock> {
    return this.state.dishes.stock;
  }

  removeCookingJob(id: string): boolean {
    const job = this.state.cooking.jobs.find((candidate) => candidate.id === id);
    if (!job) return false;
    this.update({
      ...this.state,
      cooking: { jobs: this.state.cooking.jobs.filter((candidate) => candidate.id !== id) },
    });
    eventBus.emitSafely(GameEvents.COOKING_JOBS_CHANGED, { stationObjectId: job.stationObjectId });
    return true;
  }

  getCookingJob(id: string): DeepReadonly<CookingJob> | undefined {
    return this.state.cooking.jobs.find((job) => job.id === id);
  }

  getCookingJobsForStation(stationObjectId: string): ReadonlyArray<DeepReadonly<CookingJob>> {
    return this.state.cooking.jobs.filter((job) => job.stationObjectId === stationObjectId);
  }

  getAllCookingJobs(): ReadonlyArray<DeepReadonly<CookingJob>> {
    return this.state.cooking.jobs;
  }

  replaceState(state: unknown): boolean {
    const validation = validateGameState(state);
    if (!validation.ok) {
      console.error(`GameStore refused invalid state: ${validation.errors.join('; ')}`);
      return false;
    }
    // TODO(RG-42): migrate older save versions before validating/replacing them.
    this.update(cloneState(validation.state));
    return true;
  }

  reset(): void {
    const previous = this.state;
    const next = createInitialState(timeService.now());
    this.update(next);
    if (previous.player.coins !== next.player.coins) {
      eventBus.emit(GameEvents.COINS_CHANGED, {
        coins: next.player.coins,
        delta: next.player.coins - previous.player.coins,
      });
    }
    if (previous.player.gems !== next.player.gems) {
      eventBus.emit(GameEvents.GEMS_CHANGED, {
        gems: next.player.gems,
        delta: next.player.gems - previous.player.gems,
      });
    }
    if (previous.player.xp !== next.player.xp) {
      eventBus.emit(GameEvents.XP_CHANGED, {
        xp: next.player.xp,
        delta: next.player.xp - previous.player.xp,
      });
    }
    if (previous.profile.restaurantName !== next.profile.restaurantName) {
      eventBus.emit(GameEvents.PROFILE_CHANGED, {
        restaurantName: next.profile.restaurantName,
      });
    }
    const oldInventory = previous.inventory.objects;
    const newInventory = next.inventory.objects;
    for (const defId of new Set([...Object.keys(oldInventory), ...Object.keys(newInventory)])) {
      const itemId = defId as ObjectDefId;
      const oldCount = oldInventory[itemId] ?? 0;
      const newCount = newInventory[itemId] ?? 0;
      if (oldCount !== newCount) {
        eventBus.emit(GameEvents.INVENTORY_CHANGED, {
          defId: itemId,
          count: newCount,
          delta: newCount - oldCount,
        });
      }
    }
    for (const stationObjectId of new Set(previous.cooking.jobs.map((job) => job.stationObjectId))) {
      eventBus.emitSafely(GameEvents.COOKING_JOBS_CHANGED, { stationObjectId });
    }
    for (const [recipeId, count] of Object.entries(previous.dishes.stock)) {
      if (count === undefined || count <= 0) continue;
      eventBus.emitSafely(GameEvents.DISH_STOCK_CHANGED, {
        recipeId: recipeId as RecipeId,
        count: 0,
        delta: -count,
        total: 0,
      });
    }
  }

  private update(state: GameState): void {
    this.state = freezeState(state);
    this.notifySubscriptions();
  }

  private notifySubscriptions(): void {
    for (const subscription of [...this.subscriptions]) subscription();
  }

  private isValidAmount(amount: number): boolean {
    if (Number.isInteger(amount) && Number.isFinite(amount) && amount >= 0) return true;
    const message = `GameStore action amount must be a non-negative integer; received ${amount}.`;
    if (import.meta.env.DEV) throw new Error(message);
    console.warn(message);
    return false;
  }

  private isKnownObject(defId: ObjectDefId): boolean {
    if (Object.hasOwn(OBJECT_CATALOG, defId)) return true;
    const message = `GameStore received unknown object id "${String(defId)}".`;
    if (import.meta.env.DEV) throw new Error(message);
    console.warn(message);
    return false;
  }

  private isKnownRecipe(recipeId: RecipeId): boolean {
    if (RECIPE_IDS.includes(recipeId)) return true;
    const message = `GameStore received unknown recipe id "${String(recipeId)}".`;
    if (import.meta.env.DEV) throw new Error(message);
    console.warn(message);
    return false;
  }

  private isValidStatKey(key: keyof PlayerStats): boolean {
    if (Object.hasOwn(this.state.stats, key)) return true;
    const message = `GameStore received unknown stat key "${String(key)}".`;
    if (import.meta.env.DEV) throw new Error(message);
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
  if (Object.is(first, second)) return true;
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
    profile: { ...state.profile },
    player: { ...state.player },
    meta: { ...state.meta },
    restaurant: { objects: state.restaurant.objects.map(clonePlacedObject) },
    inventory: { objects: { ...state.inventory.objects } },
    stats: { ...state.stats },
    cooking: { jobs: state.cooking.jobs.map((job) => ({ ...job })) },
    dishes: { stock: { ...state.dishes.stock } },
  };
}

function freezeState(state: GameState): GameState {
  Object.freeze(state.profile);
  Object.freeze(state.player);
  Object.freeze(state.meta);
  for (const object of state.restaurant.objects) {
    Object.freeze(object.origin);
    Object.freeze(object);
  }
  Object.freeze(state.restaurant.objects);
  Object.freeze(state.restaurant);
  Object.freeze(state.inventory.objects);
  Object.freeze(state.inventory);
  Object.freeze(state.stats);
  for (const job of state.cooking.jobs) Object.freeze(job);
  Object.freeze(state.cooking.jobs);
  Object.freeze(state.cooking);
  Object.freeze(state.dishes.stock);
  Object.freeze(state.dishes);
  return Object.freeze(state);
}

function clonePlacedObject(record: PlacedObjectRecord): PlacedObjectRecord {
  return { ...record, origin: { ...record.origin } };
}
