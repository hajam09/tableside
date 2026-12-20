import type { GameState } from '../types/gameState';
import { Direction } from '../utils/direction';
import type { PlacedObjectRecord } from '../types/gameState';

export const STARTING_COINS = 500;
export const STARTING_GEMS = 5;
export const STARTING_LEVEL = 1;
export const STARTING_XP = 0;
// Incremented for READY jobs and the dish stock slice.
export const SAVE_VERSION = 7;

export const STARTER_OBJECTS: readonly PlacedObjectRecord[] = [
  {
    id: 'starter-table',
    defId: 'table_small',
    origin: { col: 5, row: 5 },
    orientation: 0,
    facing: null,
  },
  {
    id: 'starter-chair-se',
    defId: 'chair_basic',
    origin: { col: 4, row: 5 },
    orientation: 0,
    facing: Direction.SE,
  },
  {
    id: 'starter-chair-sw',
    defId: 'chair_basic',
    origin: { col: 5, row: 4 },
    orientation: 0,
    facing: Direction.SW,
  },
  {
    id: 'starter-stove',
    defId: 'stove_basic',
    origin: { col: 3, row: 3 },
    orientation: 0,
    facing: Direction.SE,
  },
];

export function createInitialState(now: number): GameState {
  return {
    profile: { restaurantName: 'My Restaurant' },
    player: {
      coins: STARTING_COINS,
      gems: STARTING_GEMS,
      xp: STARTING_XP,
      level: STARTING_LEVEL,
    },
    meta: {
      createdAt: now,
      lastSavedAt: null,
      saveVersion: SAVE_VERSION,
    },
    restaurant: { objects: STARTER_OBJECTS.map(clonePlacedObject) },
    inventory: { objects: {} },
    stats: {
      totalCoinsEarned: 0,
      totalCoinsSpent: 0,
      totalXpEarned: 0,
      dishesCooked: 0,
      dishesServed: 0,
      customersServed: 0,
      customersLost: 0,
      objectsPlaced: 0,
      objectsSold: 0,
    },
    cooking: { jobs: [] },
    dishes: { stock: {} },
  };
}

function clonePlacedObject(record: PlacedObjectRecord): PlacedObjectRecord {
  return { ...record, origin: { ...record.origin } };
}
