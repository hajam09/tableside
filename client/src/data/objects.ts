import { ImageKeys } from './assetManifest';
import type { ImageKey } from './assetManifest';
import type { Footprint } from '../types/grid';

export enum ObjectCategory {
  TABLE = 'TABLE',
  CHAIR = 'CHAIR',
  STOVE = 'STOVE',
  DECOR = 'DECOR',
}

export enum StationType {
  STOVE = 'STOVE',
}

export enum ShopTab {
  TABLES = 'TABLES',
  CHAIRS = 'CHAIRS',
  KITCHEN = 'KITCHEN',
  DECOR = 'DECOR',
}

export interface ObjectDefinition {
  id: string;
  name: string;
  description: string;
  category: ObjectCategory;
  footprint: Footprint;
  blocksMovement: boolean;
  cost: number;
  unlockLevel: number;
  textureKey: ImageKey;
  iconKey: ImageKey;
  sortOrder: number;
  tint?: number;
  ambience?: number;
  purchasable: boolean;
  maxSeats?: number;
  station?: { type: StationType; slots: number };
}

/** Place a future currency field beside cost; this catalog currently uses coins only. */
export const OBJECT_CATALOG = {
  table_small: {
    id: 'table_small',
    name: 'Small Table',
    description: 'A cozy table for a small group.',
    category: ObjectCategory.TABLE,
    footprint: { cols: 1, rows: 1 },
    blocksMovement: true,
    cost: 50,
    unlockLevel: 1,
    textureKey: ImageKeys.TABLE_SMALL,
    iconKey: ImageKeys.ICON_TABLE_SMALL,
    sortOrder: 10,
    maxSeats: 4,
    ambience: 0,
    purchasable: true,
  },
  table_large: {
    id: 'table_large',
    name: 'Large Table',
    description: 'A roomy table for a lively gathering.',
    category: ObjectCategory.TABLE,
    footprint: { cols: 2, rows: 1 },
    blocksMovement: true,
    cost: 120,
    unlockLevel: 1,
    textureKey: ImageKeys.TABLE_LARGE,
    iconKey: ImageKeys.ICON_TABLE_LARGE,
    sortOrder: 20,
    maxSeats: 6,
    ambience: 0,
    purchasable: true,
  },
  table_family: {
    id: 'table_family',
    name: 'Family Table',
    description: 'A welcoming table with room for everyone.',
    category: ObjectCategory.TABLE,
    footprint: { cols: 2, rows: 2 },
    blocksMovement: true,
    cost: 300,
    unlockLevel: 6,
    textureKey: ImageKeys.TABLE_FAMILY,
    iconKey: ImageKeys.ICON_TABLE_FAMILY,
    sortOrder: 30,
    maxSeats: 8,
    ambience: 2,
    purchasable: true,
  },
  chair_basic: {
    id: 'chair_basic',
    name: 'Basic Chair',
    description: 'A dependable seat for your guests.',
    category: ObjectCategory.CHAIR,
    footprint: { cols: 1, rows: 1 },
    // Chairs do not block movement so customers can enter the chair cell; RG-17 may refine this.
    blocksMovement: false,
    cost: 20,
    unlockLevel: 1,
    textureKey: ImageKeys.CHAIR_FRONT,
    iconKey: ImageKeys.ICON_CHAIR_BASIC,
    sortOrder: 10,
    ambience: 0,
    purchasable: true,
  },
  chair_cushioned: {
    id: 'chair_cushioned',
    name: 'Cushioned Chair',
    description: 'A soft seat in a cheerful red fabric.',
    category: ObjectCategory.CHAIR,
    footprint: { cols: 1, rows: 1 },
    blocksMovement: false,
    cost: 45,
    unlockLevel: 3,
    textureKey: ImageKeys.CHAIR_FRONT,
    iconKey: ImageKeys.ICON_CHAIR_CUSHIONED,
    sortOrder: 20,
    tint: 0xd9534f,
    ambience: 1,
    purchasable: true,
  },
  stove_basic: {
    id: 'stove_basic',
    name: 'Basic Stove',
    description: 'A reliable stove with two burners.',
    category: ObjectCategory.STOVE,
    footprint: { cols: 1, rows: 1 },
    blocksMovement: true,
    cost: 150,
    unlockLevel: 1,
    textureKey: ImageKeys.STOVE_FRONT,
    iconKey: ImageKeys.ICON_STOVE_BASIC,
    sortOrder: 10,
    station: { type: StationType.STOVE, slots: 2 },
    purchasable: true,
  },
  stove_double: {
    id: 'stove_double',
    name: 'Double Stove',
    description: 'A sturdy steel stove with four burners.',
    category: ObjectCategory.STOVE,
    footprint: { cols: 1, rows: 1 },
    blocksMovement: true,
    cost: 400,
    unlockLevel: 5,
    textureKey: ImageKeys.STOVE_FRONT,
    iconKey: ImageKeys.ICON_STOVE_DOUBLE,
    sortOrder: 20,
    tint: 0x6d91ad,
    station: { type: StationType.STOVE, slots: 4 },
    purchasable: true,
  },
  plant_small: {
    id: 'plant_small',
    name: 'Potted Plant',
    description: 'A leafy accent to brighten the room.',
    category: ObjectCategory.DECOR,
    footprint: { cols: 1, rows: 1 },
    blocksMovement: true,
    cost: 30,
    unlockLevel: 2,
    textureKey: ImageKeys.PLANT_SMALL,
    iconKey: ImageKeys.ICON_PLANT_SMALL,
    sortOrder: 10,
    ambience: 2,
    purchasable: true,
  },
  floor_lamp: {
    id: 'floor_lamp',
    name: 'Floor Lamp',
    description: 'A warm lamp for a softer evening glow.',
    category: ObjectCategory.DECOR,
    footprint: { cols: 1, rows: 1 },
    blocksMovement: true,
    cost: 60,
    unlockLevel: 3,
    textureKey: ImageKeys.FLOOR_LAMP,
    iconKey: ImageKeys.ICON_FLOOR_LAMP,
    sortOrder: 20,
    ambience: 3,
    purchasable: true,
  },
  fountain: {
    id: 'fountain',
    name: 'Fountain',
    description: 'A tranquil centerpiece with gently flowing water.',
    category: ObjectCategory.DECOR,
    footprint: { cols: 2, rows: 2 },
    blocksMovement: true,
    cost: 500,
    unlockLevel: 8,
    textureKey: ImageKeys.FOUNTAIN,
    iconKey: ImageKeys.ICON_FOUNTAIN,
    sortOrder: 30,
    ambience: 10,
    purchasable: true,
  },
} as const satisfies Record<string, ObjectDefinition>;

export type ObjectDefId = keyof typeof OBJECT_CATALOG;

const TAB_ORDER: readonly ShopTab[] = [
  ShopTab.TABLES,
  ShopTab.CHAIRS,
  ShopTab.KITCHEN,
  ShopTab.DECOR,
];

export const OBJECT_IDS = (Object.keys(OBJECT_CATALOG) as ObjectDefId[]).sort(
  (firstId, secondId) => {
    const first = OBJECT_CATALOG[firstId];
    const second = OBJECT_CATALOG[secondId];
    return (
      TAB_ORDER.indexOf(getShopTab(first.category)) -
        TAB_ORDER.indexOf(getShopTab(second.category)) ||
      first.sortOrder - second.sortOrder ||
      firstId.localeCompare(secondId)
    );
  },
);

export function getObjectDef(id: ObjectDefId): ObjectDefinition {
  return OBJECT_CATALOG[id];
}

export function getShopTab(category: ObjectCategory): ShopTab {
  switch (category) {
    case ObjectCategory.TABLE:
      return ShopTab.TABLES;
    case ObjectCategory.CHAIR:
      return ShopTab.CHAIRS;
    case ObjectCategory.STOVE:
      // Future station categories should also map into the kitchen tab.
      return ShopTab.KITCHEN;
    case ObjectCategory.DECOR:
      return ShopTab.DECOR;
  }
}
