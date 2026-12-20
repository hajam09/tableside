import { ImageKeys } from './assetManifest';
import type { ImageKey } from './assetManifest';
import type { Footprint } from '../types/grid';

export enum ObjectCategory {
  TABLE = 'TABLE',
  CHAIR = 'CHAIR',
  STOVE = 'STOVE',
  // DECOR is added in a later ticket.
}

export enum StationType {
  STOVE = 'STOVE',
}

export interface ObjectDefinition {
  id: string;
  name: string;
  category: ObjectCategory;
  footprint: Footprint;
  blocksMovement: boolean;
  cost: number;
  unlockLevel: number;
  textureKey: ImageKey;
  maxSeats?: number;
  station?: { type: StationType; slots: number };
}

export const OBJECT_CATALOG = {
  table_small: {
    id: 'table_small',
    name: 'Small table',
    category: ObjectCategory.TABLE,
    footprint: { cols: 1, rows: 1 },
    blocksMovement: true,
    cost: 50,
    unlockLevel: 1,
    textureKey: ImageKeys.TABLE_SMALL,
    maxSeats: 4,
  },
  table_large: {
    id: 'table_large',
    name: 'Large table',
    category: ObjectCategory.TABLE,
    footprint: { cols: 2, rows: 1 },
    blocksMovement: true,
    cost: 120,
    unlockLevel: 1,
    textureKey: ImageKeys.TABLE_LARGE,
    maxSeats: 6,
  },
  chair_basic: {
    id: 'chair_basic',
    name: 'Basic chair',
    category: ObjectCategory.CHAIR,
    footprint: { cols: 1, rows: 1 },
    // Chairs do not block movement so customers can enter the chair cell; RG-17 may refine this.
    blocksMovement: false,
    cost: 20,
    unlockLevel: 1,
    textureKey: ImageKeys.CHAIR_FRONT,
  },
  stove_basic: {
    id: 'stove_basic',
    name: 'Basic stove',
    category: ObjectCategory.STOVE,
    footprint: { cols: 1, rows: 1 },
    blocksMovement: true,
    cost: 150,
    unlockLevel: 1,
    textureKey: ImageKeys.STOVE_FRONT,
    station: { type: StationType.STOVE, slots: 2 },
  },
} as const satisfies Record<string, ObjectDefinition>;

export type ObjectDefId = keyof typeof OBJECT_CATALOG;

export function getObjectDef(id: ObjectDefId): ObjectDefinition {
  return OBJECT_CATALOG[id];
}
