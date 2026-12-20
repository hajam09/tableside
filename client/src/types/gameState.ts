import type { ObjectDefId } from '../data/objects';
import type { Orientation } from './grid';
import type { Direction } from '../utils/direction';
import type { GridPosition } from './index';

export interface PlacedObjectRecord {
  id: string;
  defId: ObjectDefId;
  origin: GridPosition;
  orientation: Orientation;
  facing: Direction | null;
}

export interface GameState {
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
}

export type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;
