import { MAX_LEVEL } from '../constants/gameConstants';
import { buildCellStates, STARTING_LAYOUT } from '../data/layouts';
import { OBJECT_IDS, ObjectCategory, getObjectDef } from '../data/objects';
import { xpForLevel } from '../data/progression';
import { CellState } from '../types/grid';
import type { GameState, PlacedObjectRecord } from '../types/gameState';
import { Direction } from '../utils/direction';
import { RECIPE_IDS } from '../data/recipes';
import { CookingStatus, type CookingJob } from '../types/cooking';

export type GameStateValidationResult =
  | { ok: true; state: GameState }
  | { ok: false; errors: string[] };

const KNOWN_OBJECT_IDS = new Set<string>(OBJECT_IDS);
const VALID_DIRECTIONS = new Set<string>(Object.values(Direction));
const LAYOUT_CELLS = buildCellStates(STARTING_LAYOUT);

export function validateGameState(value: unknown): GameStateValidationResult {
  const errors: string[] = [];
  if (!isRecord(value)) return { ok: false, errors: ['state must be an object'] };

  const profile = requiredRecord(value.profile, 'profile', errors);
  const player = requiredRecord(value.player, 'player', errors);
  const meta = requiredRecord(value.meta, 'meta', errors);
  const inventory = requiredRecord(value.inventory, 'inventory', errors);
  const stats = requiredRecord(value.stats, 'stats', errors);
  const restaurant = requiredRecord(value.restaurant, 'restaurant', errors);
  const cooking = requiredRecord(value.cooking, 'cooking', errors);
  const dishes = requiredRecord(value.dishes, 'dishes', errors);

  if (profile) {
    const name = profile.restaurantName;
    if (typeof name !== 'string' || normalizeName(name).length < 1 || normalizeName(name).length > 24) {
      errors.push('profile.restaurantName must contain 1 to 24 non-whitespace characters');
    }
  }

  if (player) {
    for (const key of ['coins', 'gems', 'xp', 'level'] as const) {
      if (!isNonNegativeInteger(player[key])) errors.push(`player.${key} must be a non-negative integer`);
    }
    if (isNonNegativeInteger(player.level) && (player.level < 1 || player.level > MAX_LEVEL)) {
      errors.push(`player.level must be between 1 and ${MAX_LEVEL}`);
    }
    if (
      isNonNegativeInteger(player.xp) &&
      isNonNegativeInteger(player.level) &&
      player.level >= 1 &&
      player.level <= MAX_LEVEL
    ) {
      const maxXp = player.level === MAX_LEVEL ? 0 : xpForLevel(player.level);
      if (player.xp >= maxXp && !(player.level === MAX_LEVEL && player.xp === 0)) {
        errors.push('player.xp must be below the current level threshold (or 0 at max level)');
      }
    }
  }

  if (meta) {
    if (!isNonNegativeInteger(meta.createdAt)) errors.push('meta.createdAt must be a non-negative integer');
    if (meta.lastSavedAt !== null && !isNonNegativeInteger(meta.lastSavedAt)) {
      errors.push('meta.lastSavedAt must be null or a non-negative integer');
    }
    if (!isNonNegativeInteger(meta.saveVersion)) errors.push('meta.saveVersion must be a non-negative integer');
  }

  if (stats) {
    for (const key of [
      'totalCoinsEarned',
      'totalCoinsSpent',
      'totalXpEarned',
      'dishesCooked',
      'dishesServed',
      'customersServed',
      'customersLost',
      'objectsPlaced',
      'objectsSold',
    ] as const) {
      if (!isNonNegativeInteger(stats[key])) errors.push(`stats.${key} must be a non-negative integer`);
    }
  }

  if (inventory) {
    const objects = requiredRecord(inventory.objects, 'inventory.objects', errors);
    if (objects) {
      for (const [defId, count] of Object.entries(objects)) {
        if (!KNOWN_OBJECT_IDS.has(defId)) errors.push(`inventory.objects has unknown object "${defId}"`);
        if (!isNonNegativeInteger(count) || count === 0) {
          errors.push(`inventory.objects.${defId} must be a positive integer`);
        }
      }
    }
  }

  if (restaurant) {
    const records = restaurant.objects;
    if (!Array.isArray(records)) {
      errors.push('restaurant.objects must be an array');
    } else {
      validatePlacedObjects(records, errors);
    }
  }

  if (cooking) {
    if (!Array.isArray(cooking.jobs)) {
      errors.push('cooking.jobs must be an array');
    } else {
      validateCookingJobs(cooking.jobs, restaurant, errors);
    }
    if (dishes) {
      const stock = requiredRecord(dishes.stock, 'dishes.stock', errors);
      if (stock) {
        for (const [recipeId, count] of Object.entries(stock)) {
          if (!RECIPE_IDS.includes(recipeId as (typeof RECIPE_IDS)[number])) {
            errors.push(`dishes.stock has unknown recipe "${recipeId}"`);
          }
          if (!isNonNegativeInteger(count) || count === 0) {
            errors.push(`dishes.stock.${recipeId} must be a positive integer`);
          }
        }
        // Capacity may change between versions; saves remain valid when stock exceeds it.
      }
    }
  }

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, state: value as unknown as GameState };
}

function validateCookingJobs(
  jobs: unknown[],
  restaurant: Record<string, unknown> | null,
  errors: string[],
): void {
  const ids = new Set<string>();
  const slots = new Set<string>();
  const records = Array.isArray(restaurant?.objects) ? restaurant.objects : [];
  const placedById = new Map<string, Record<string, unknown>>();
  for (const value of records) {
    if (isRecord(value) && typeof value.id === 'string') placedById.set(value.id, value);
  }

  jobs.forEach((value, index) => {
    const path = `cooking.jobs[${index}]`;
    if (!isRecord(value)) {
      errors.push(`${path} must be an object`);
      return;
    }
    const job = value as Partial<CookingJob> & Record<string, unknown>;
    if (typeof job.id !== 'string' || job.id.length === 0) {
      errors.push(`${path}.id must be a non-empty string`);
    } else if (ids.has(job.id)) {
      errors.push(`cooking.jobs has duplicate id "${job.id}"`);
    } else {
      ids.add(job.id);
    }

    const stationRecord =
      typeof job.stationObjectId === 'string' ? placedById.get(job.stationObjectId) : undefined;
    if (!stationRecord) {
      errors.push(`${path} references unknown station "${String(job.stationObjectId)}"`);
    } else if (typeof stationRecord.defId === 'string' && KNOWN_OBJECT_IDS.has(stationRecord.defId)) {
      const stationDefinition = getObjectDef(stationRecord.defId as PlacedObjectRecord['defId']).station;
      if (!stationDefinition) {
        errors.push(`${path} references object "${job.stationObjectId}" that is not a station`);
      } else if (
        !Number.isInteger(job.slotIndex) ||
        typeof job.slotIndex !== 'number' ||
        job.slotIndex < 0 ||
        job.slotIndex >= stationDefinition.slots
      ) {
        errors.push(`${path}.slotIndex must be within the station slot range`);
      }
    }

    if (Number.isInteger(job.slotIndex) && typeof job.stationObjectId === 'string') {
      const slotKey = `${job.stationObjectId}:${job.slotIndex}`;
      if (slots.has(slotKey)) errors.push(`cooking.jobs has duplicate station slot "${slotKey}"`);
      else slots.add(slotKey);
    }
    if (typeof job.recipeId !== 'string' || !RECIPE_IDS.includes(job.recipeId as (typeof RECIPE_IDS)[number])) {
      errors.push(`${path}.recipeId is unknown`);
    }
    if (
      typeof job.startedAt !== 'number' ||
      !Number.isFinite(job.startedAt) ||
      job.startedAt < 0
    ) {
      errors.push(`${path}.startedAt must be a finite non-negative number`);
    }
    if (!isNonNegativeInteger(job.durationMs) || job.durationMs === 0) {
      errors.push(`${path}.durationMs must be a positive integer`);
    }
    if (!isNonNegativeInteger(job.ingredientCostPaid)) {
      errors.push(`${path}.ingredientCostPaid must be a non-negative integer`);
    }
    if (!Object.values(CookingStatus).includes(job.status as CookingStatus)) {
      errors.push(`${path}.status is unknown`);
    }
  });
}

function validatePlacedObjects(records: unknown[], errors: string[]): void {
  const ids = new Set<string>();
  const occupied = new Map<string, string>();

  records.forEach((value, index) => {
    const path = `restaurant.objects[${index}]`;
    if (!isRecord(value)) {
      errors.push(`${path} must be an object`);
      return;
    }
    const record = value as Partial<PlacedObjectRecord> & Record<string, unknown>;
    if (typeof record.id !== 'string' || record.id.length === 0) {
      errors.push(`${path}.id must be a non-empty string`);
    } else if (ids.has(record.id)) {
      errors.push(`restaurant.objects has duplicate id "${record.id}"`);
    } else {
      ids.add(record.id);
    }
    const hasKnownDefinition =
      typeof record.defId === 'string' && KNOWN_OBJECT_IDS.has(record.defId);
    if (!hasKnownDefinition) {
      errors.push(`${path}.defId is unknown`);
    }

    const definition = hasKnownDefinition ? getObjectDef(record.defId as PlacedObjectRecord['defId']) : null;
    const validOrigin =
      isRecord(record.origin) &&
      isNonNegativeInteger(record.origin.col) &&
      isNonNegativeInteger(record.origin.row);
    if (!validOrigin) {
      errors.push(`${path}.origin must contain non-negative integer col and row`);
    }
    const validOrientation = record.orientation === 0 || record.orientation === 1;
    if (!validOrientation) {
      errors.push(`${path}.orientation must be 0 or 1`);
    }

    if (definition) {
      const needsFacing =
        definition.category === ObjectCategory.CHAIR ||
        definition.category === ObjectCategory.STOVE;
      if (
        (needsFacing &&
          (typeof record.facing !== 'string' || !VALID_DIRECTIONS.has(record.facing))) ||
        (!needsFacing && record.facing !== null)
      ) {
        errors.push(`${path}.facing is invalid for ${record.defId}`);
      }
    }

    if (validOrigin && definition && validOrientation) {
      const origin = record.origin as { col: number; row: number };
      const orientation = record.orientation as 0 | 1;
      const cols = orientation === 1 ? definition.footprint.rows : definition.footprint.cols;
      const rows = orientation === 1 ? definition.footprint.cols : definition.footprint.rows;
      for (let row = origin.row; row < origin.row + rows; row += 1) {
        for (let col = origin.col; col < origin.col + cols; col += 1) {
          if (row >= LAYOUT_CELLS.length || col >= (LAYOUT_CELLS[0]?.length ?? 0)) {
            errors.push(`${path} footprint does not fit inside the restaurant layout`);
            continue;
          }
          if (LAYOUT_CELLS[row][col] === CellState.VOID) {
            errors.push(`${path} footprint overlaps a void cell`);
          }
          const cellKey = `${col},${row}`;
          const existingId = occupied.get(cellKey);
          if (occupied.has(cellKey)) {
            errors.push(`${path} footprint overlaps placed object "${existingId}"`);
          } else if (typeof record.id === 'string') {
            occupied.set(cellKey, record.id);
          }
        }
      }
    }
  });
}

function requiredRecord(
  value: unknown,
  path: string,
  errors: string[],
): Record<string, unknown> | null {
  if (!isRecord(value)) {
    errors.push(`${path} must be an object`);
    return null;
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0;
}

function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}
