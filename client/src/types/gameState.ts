import type { ObjectDefId } from '../data/objects';
import type { Orientation } from './grid';
import type { Direction } from '../utils/direction';
import type { GridPosition } from './index';
import type { CookingJob } from './cooking';
import type { DishStock } from './dishes';

export interface PlacedObjectRecord {
  id: string;
  defId: ObjectDefId;
  origin: GridPosition;
  orientation: Orientation;
  facing: Direction | null;
}

export interface PlayerStats {
  totalCoinsEarned: number;
  totalCoinsSpent: number;
  totalXpEarned: number;
  dishesCooked: number;
  dishesServed: number;
  customersServed: number;
  customersLost: number;
  objectsPlaced: number;
  objectsSold: number;
}

export interface GameState {
  profile: {
    restaurantName: string;
  };
  player: {
    coins: number;
    gems: number;
    xp: number;
    level: number;
  };
  meta: {
    createdAt: number;
    lastSavedAt: number | null;
    saveVersion: number;
  };
  restaurant: {
    objects: PlacedObjectRecord[];
  };
  inventory: {
    objects: Partial<Record<ObjectDefId, number>>;
  };
  stats: PlayerStats;
  cooking: { jobs: CookingJob[] };
  dishes: { stock: DishStock };
  // Future slice: customers.
}

export type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;
